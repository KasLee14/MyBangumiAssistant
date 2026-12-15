/** 从独立需求和模板关系选择增量回归。 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { REGRESSION_INPUTS } from '@bgm/contract';

import { audit } from '../../.agents/skills/regression-testing/scripts/audit.mjs';
import {
  parseTemplateCaseKeys,
  parseTemplateSchemas
} from '../../web/tools/parse-view-schemas.mjs';
import { blocked } from '../dist/src/utils/web/interaction/history.js';
import { INTERACTION_CASES, runInteractionCases } from '../dist/src/utils/web/interaction/index.js';
import { auditScenarios, regressionCatalog } from '../dist/src/utils/web/regression/index.js';
import { VISUAL_CASES } from '../dist/src/utils/web/visual/cases.js';
import { isLoopbackOrigin, runVisualCases } from '../dist/src/utils/web/visual/index.js';

const profile = JSON.parse(readFileSync('regression.profile.json', 'utf8'));
const args = process.argv.slice(2);
const full = args.includes('--full');
const templates = Object.keys(parseTemplateSchemas());
const templateCases = parseTemplateCaseKeys();
const kinds = Object.keys(REGRESSION_INPUTS);
const missingTemplateCases = VISUAL_CASES.flatMap(item => {
  if (item.template === undefined) return [];
  const keys = templateCases[item.template];
  return keys?.includes(item.case) ? [] : [`${item.id} (${item.template}@${item.case})`];
});
const repeatedTemplateCases = Object.entries(templateCases).flatMap(([template, keys]) =>
  keys.filter((key, index) => keys.indexOf(key) !== index).map(key => `${template}@${key}`)
);
if (missingTemplateCases.length) {
  throw Error('视觉用例在前端模板表中找不到参数：' + missingTemplateCases.join('、'));
}
if (repeatedTemplateCases.length) {
  throw Error('前端模板表的用例键重复：' + repeatedTemplateCases.join('、'));
}
const requirements = [];
function need(layer, id) {
  requirements.push({ layer, id, title: id });
}
for (const key of templates) {
  if (!profile.templates[key]) throw Error('模板未映射 ' + key);
  need('模板', 'visual.' + key);
  need('交互', 'action.' + key);
}
for (const key of kinds) {
  if (
    Object.values(profile.templates)
      .flat()
      .filter(k => k === key).length !== 1
  )
    throw Error('组件映射不完整 ' + key);
  need('回放', 'replay.' + key);
  need('真实', 'live.' + key);
}
for (const rule of profile.rules) need('规则', rule);
for (const flow of Object.keys(profile.flows)) need('流程', flow);
const visual = VISUAL_CASES.filter(item => item.component !== 'SelfCheck');
const cases = INTERACTION_CASES.map(item => {
  const rule = item.rule ?? item.id;
  const key =
    profile.rules.includes(rule) || item.mode === 'flow'
      ? rule
      : item.mode
        ? item.mode + '.' + item.template
        : 'action.' + item.template;
  return {
    id: item.id,
    covers: [key],
    assertions: item.steps.filter(s => !['click', 'press'].includes(s.kind)).map(s => s.label)
  };
});
for (const item of visual) {
  const key = item.template ? 'visual.' + item.template : 'visual.' + item.id;
  if (!item.template) need('组件视觉', key);
  const shape = 'shape.' + item.id;
  if (item.template) need('模板用例', shape);
  cases.push({
    id: item.id,
    covers: item.template ? [key, shape] : [key],
    assertions: [
      ...(item.assert ?? []).map(a => a.label),
      ...(item.shot === 'none' ? [] : ['像素'])
    ]
  });
}
const results = [];
function report() {
  const rows = audit({ requirements, cases, results });
  mkdirSync('runtime/interaction', { recursive: true });
  writeFileSync(
    'runtime/interaction/' + (args.includes('--audit') ? 'audit' : 'report') + '.json',
    JSON.stringify({ requirements, cases, results, rows }, null, 2)
  );
  for (const layer of new Set(rows.map(r => r.layer))) {
    const group = rows.filter(r => r.layer === layer);
    console.log(
      layer,
      '登记',
      group.filter(r => r.ids.length).length + '/' + group.length,
      '本批验证',
      group.filter(r => r.status === 'pass').length
    );
  }
  const missing = rows.filter(r => !r.ids.length);
  if (missing.length) {
    console.error(
      '缺少用例',
      missing.map(r => r.id)
    );
    process.exitCode = 1;
  }
  console.log(
    '尚无独立用户流程的结果种类',
    kinds.filter(k => !Object.values(profile.flows).flat().includes(k)).join(', ')
  );
  const { scenarios } = regressionCatalog();
  const mapping = auditScenarios({ scenarios, templates: Object.keys(profile.templates) });
  if (mapping.length) {
    console.error('场景映射问题', mapping);
    process.exitCode = 1;
  } else {
    console.log('场景映射', scenarios.length, '个场景，全部原始用例可追溯');
  }
}
if (args.includes('--audit')) report();
else {
  const origin = args.includes('--origin')
    ? args[args.indexOf('--origin') + 1]
    : 'http://127.0.0.1:8787';
  if (!origin || !isLoopbackOrigin(origin)) throw Error('需要本机服务地址');
  const git = (...params) =>
    execFileSync('git', params, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
  const files = full
    ? []
    : [...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')];
  const targets = new Set();
  const broad =
    !files.length ||
    files.some(file => {
      const match = file.match(/template-cards\/([^/]+)\//);
      if (!match || !profile.templates[match[1]]) return true;
      targets.add(match[1]);
      return false;
    });
  const components = [...targets].flatMap(key => profile.templates[key]);
  const relevant = item =>
    broad ||
    targets.has(item.template) ||
    components.includes(item.template ?? item.kind) ||
    profile.flows[item.id]?.some(k => components.includes(k));
  const picks = INTERACTION_CASES.filter(
    item =>
      relevant(item) &&
      (full ||
        (!item.steps.some(s => s.kind === 'popup') &&
          item.mode !== 'flow' &&
          (item.mode !== 'live' || args.includes('--live'))))
  );
  const shots = visual.filter(relevant);
  console.log(
    '选中场景',
    picks.length,
    '视觉',
    shots.length,
    '范围',
    broad ? '全项目' : [...targets]
  );
  const token = process.env.BGM_INTERACTION_TOKEN ?? process.env.BGM_VISUAL_TOKEN;
  const options = { origin, timeoutMs: 30000, ...(token ? { token } : {}) };
  if (!picks.length && !shots.length) throw Error('没有选中用例');
  try {
    for (const group of [
      picks.filter(i => !i.mode || i.mode === 'replay'),
      shots,
      picks.filter(i => i.mode === 'live'),
      picks.filter(i => i.mode === 'flow')
    ]) {
      if (!group.length) continue;
      if (group === shots) {
        const runs = await runVisualCases(group, { ...options, reset: true, record: false });
        for (const run of runs)
          results.push({
            id: run.caseId,
            status: run.status === 'pass' ? 'pass' : run.status === 'missing' ? 'pending' : 'fail',
            detail: run.status
          });
      } else {
        const runs = await runInteractionCases(options, group);
        for (const item of runs)
          results.push({
            id: item.id,
            status: item.ok ? 'pass' : blocked(item.message) ? 'blocked' : 'fail',
            detail: item.message
          });
      }
    }
  } finally {
    report();
  }
  for (const row of results.filter(r => r.status !== 'pass')) {
    console.error(row);
    process.exitCode = 1;
  }
}
