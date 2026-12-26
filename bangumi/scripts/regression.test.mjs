import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { REGRESSION_INPUTS } from '@bgm/contract';

import { verifyTurn } from '../dist/src/utils/web/interaction/flow.js';
import { blocked } from '../dist/src/utils/web/interaction/history.js';
import { INTERACTION_CASES, interactionCatalog } from '../dist/src/utils/web/interaction/index.js';
import {
  interactionCheckResult,
  visualCheckResult
} from '../dist/src/utils/web/regression/checks.js';
import {
  auditScenarios,
  buildScenarios,
  listReports,
  newReportId,
  planChecks,
  readReport,
  regressionCatalog,
  regressionResults,
  runRegressionChecks,
  writeReport
} from '../dist/src/utils/web/regression/index.js';
import { VISUAL_CASES } from '../dist/src/utils/web/visual/cases.js';
import { diffBitmaps } from '../dist/src/utils/web/visual/diff.js';
import { decodePng, encodePng } from '../dist/src/utils/web/visual/png.js';
import { audit } from './regression-audit.mjs';

test('每种结果拥有独立的真实请求和样本路径，目录可按目标过滤', () => {
  const ids = INTERACTION_CASES.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(interactionCatalog('').cases.length, ids.length);
  for (const kind of Object.keys(REGRESSION_INPUTS)) {
    const rows = interactionCatalog(kind).cases;
    for (const mode of ['live', 'replay'])
      assert.ok(rows.some(item => item.id === mode + '-' + kind && item.mode === mode));
  }
});

test('追问的工具齐全但实体错误时必须失败', () => {
  const tool = (name, args, data) => ({
    name,
    argsText: JSON.stringify(args),
    result: { data, isError: false }
  });
  const search = tool(
    'search_subjects',
    { keyword: '轻音少女' },
    { kind: 'subject_search', data: [{ id: 1424 }] }
  );
  const id = Number(verifyTurn('search', [search], 0));
  const detail = tool('get_details', { id }, { kind: 'subject_details', data: { id } });
  const cast = tool(
    'get_relations',
    { source_id: id },
    { kind: 'subject_characters', subjectId: id, data: [{}] }
  );
  assert.match(verifyTurn('follow', [detail, cast], id), /1424/);
  assert.throws(
    () => verifyTurn('follow', [detail, { ...cast, argsText: '{"source_id":1425}' }], id),
    /追问目标/
  );
  cast.result.data.subjectId = 1425;
  assert.throws(() => verifyTurn('follow', [detail, cast], id), /追问目标/);
  assert.throws(() => verifyTurn('follow', [detail], id), /缺少成功结果/);
});

test('覆盖审计区分缺口、未运行、环境阻塞和失败，并拒绝无断言用例', () => {
  const requirements = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
  const cases = requirements
    .slice(1)
    .map(({ id }) => ({ id, covers: [id], assertions: ['确认目标'] }));
  const results = [
    { id: 'c', status: 'blocked' },
    { id: 'd', status: 'fail' },
    { id: 'e', status: 'pass' }
  ];
  assert.deepEqual(
    audit({ requirements, cases, results }).map(row => row.status),
    ['missing', 'pending', 'blocked', 'fail', 'pass']
  );
  assert.throws(() => audit({ requirements, cases: [...cases, cases[0]] }), /重复/);
  assert.throws(
    () => audit({ requirements, cases: [{ id: 'bad', covers: ['a'], assertions: [] }] }),
    /没有断言/
  );
  assert.throws(
    () => audit({ requirements, cases, results: [{ id: 'unknown', status: 'pass' }] }),
    /无效执行结果/
  );
  assert.equal(blocked('BGM_NETWORK_ERROR'), true);
  assert.equal(blocked('首行作品不符'), false);
});

test('全量清单按实际登记拼成目录', () => {
  const { cases } = regressionCatalog();
  const expected =
    INTERACTION_CASES.length + VISUAL_CASES.filter(item => item.component !== 'SelfCheck').length;
  assert.equal(cases.length, expected);
  assert.equal(new Set(cases.map(item => item.id)).size, cases.length);
  for (const category of ['mock', 'replay', 'live', 'flow', 'visual'])
    assert.ok(
      cases.some(item => item.category === category),
      category
    );
  for (const item of cases) {
    assert.ok(item.label !== '');
    assert.ok(Array.isArray(item.steps));
    assert.equal(typeof item.args, 'object');
  }
});

test('场景图缺失时场景不挂 sceneCaseId', () => {
  const scenarios = buildScenarios(() => false);
  assert.ok(scenarios.length > 0);
  assert.equal(scenarios.filter(scene => scene.sceneCaseId !== undefined).length, 0);
});

test('视觉结果按运行目录取最新，旧产物缺少 at 也能恢复', () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-visual-results-'));
  const previous = process.env.BGM_VISUAL_ROOT;
  process.env.BGM_VISUAL_ROOT = root;
  try {
    const caseId = 'template-subject-cards@cards-text-edges';
    const oldId = '20261214135225-7125';
    const newId = '20261214140001-b64e';
    const oldDir = join(root, 'runtime', 'visual', oldId);
    const newDir = join(root, 'runtime', 'visual', newId);
    mkdirSync(oldDir, { recursive: true });
    mkdirSync(newDir, { recursive: true });
    const base = { caseId, durationMs: 1, scale: 2, expected: 'match', steps: [] };
    writeFileSync(
      join(oldDir, 'meta.json'),
      JSON.stringify({
        ...base,
        runId: oldId,
        at: 1797256345981,
        status: 'missing',
        visualStatus: 'missing',
        message: '还没有基线图；批准后才会参与比对。'
      })
    );
    writeFileSync(
      join(newDir, 'meta.json'),
      JSON.stringify({ ...base, runId: newId, status: 'pass', visualStatus: 'pass' })
    );
    const row = regressionResults().find(item => item.caseId === caseId && item.kind === 'visual');
    assert.ok(row);
    assert.equal(row.status, 'ok');
    assert.equal(row.visual?.runId, newId);
    assert.equal(row.at, Date.UTC(2026, 11, 14, 14, 0, 1));
  } finally {
    if (previous === undefined) delete process.env.BGM_VISUAL_ROOT;
    else process.env.BGM_VISUAL_ROOT = previous;
  }
});

test('批次报告按目录原样读取且只保留最近二十份', () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-regression-'));
  process.env.BGM_VISUAL_ROOT = root;
  const row = {
    caseId: 'replay-subject_search',
    category: 'replay',
    groupId: 'subject_search',
    label: 'subject_search · 样本回放',
    status: 'fail',
    ms: 1234,
    at: 1,
    steps: [{ label: '样本回放', ok: false, detail: '展示结果', ms: 10 }],
    message: '作品搜索布局错误'
  };
  const report = {
    summary: {
      id: newReportId(),
      at: 1,
      durationMs: 2000,
      total: 1,
      passed: 0,
      failed: 1,
      blocked: 0
    },
    rows: [row]
  };
  writeReport(report);
  assert.deepEqual(readReport(report.summary.id), report);
  assert.equal(listReports().length, 1);
  for (let index = 0; index < 21; index += 1)
    writeReport({ ...report, summary: { ...report.summary, id: newReportId() } });
  assert.equal(listReports().length, 20);
  assert.equal(readReport('../escape'), undefined);
  delete process.env.BGM_VISUAL_ROOT;
});

test('场景映射覆盖全部原始用例，每条用例只归属一个场景', () => {
  const { cases, scenarios } = regressionCatalog();
  assert.ok(scenarios.length > 0);
  assert.deepEqual(auditScenarios({ scenarios }), []);
  const mapped = new Set(scenarios.flatMap(scene => scene.checks.map(check => check.caseId)));
  for (const item of cases) assert.ok(mapped.has(item.id), '用例未进场景：' + item.id);
  for (const scene of scenarios) {
    assert.ok(scene.id.startsWith(scene.moduleKind + ':' + scene.moduleKey + ':'));
    assert.ok(scene.checks.length > 0);
    for (const check of scene.checks) {
      assert.ok(check.steps.length > 0, '检查项没有步骤：' + check.id);
      assert.ok(!check.id.includes(check.title), '检查项 ID 依赖展示名称：' + check.id);
      for (const step of check.steps) assert.ok(step.action.trim() !== '');
    }
  }
});

test('评论卡按数据关系聚成 9 个场景，三类检查各自独立', () => {
  const { scenarios } = regressionCatalog();
  const cards = scenarios.filter(scene => scene.moduleKey === 'comment-cards');
  assert.equal(cards.length, 9);
  const normal = cards.find(scene => scene.id === 'template:comment-cards:default');
  assert.ok(normal);
  assert.equal(normal.label, '正常结果');
  assert.deepEqual(
    normal.checks.map(check => check.kind),
    ['assertion', 'visual', 'interaction']
  );
  assert.deepEqual(
    normal.checks.map(check => check.caseId),
    ['template-comment-cards@default', 'template-comment-cards@default', 'link-comment-cards']
  );
  const overflow = cards.find(scene => scene.id === 'template:comment-cards:overflow');
  assert.ok(overflow);
  assert.equal(overflow.label, '长短评混排');
  assert.deepEqual(
    overflow.checks.map(check => check.kind),
    ['assertion', 'interaction', 'interaction']
  );
  assert.equal(overflow.checks.filter(check => check.kind === 'visual').length, 0);
  assert.deepEqual(
    overflow.checks.filter(check => check.kind === 'interaction').map(check => check.caseId),
    ['comment-toggle-1440', 'comment-toggle-960']
  );
  const empty = cards.find(scene => scene.id === 'template:comment-cards:empty');
  assert.ok(empty);
  assert.deepEqual(
    empty.checks.map(check => check.kind),
    ['assertion']
  );
});

test('同名场景不会跨模块合并，改展示名称不影响稳定 ID', () => {
  const { scenarios } = regressionCatalog();
  const empties = scenarios.filter(scene => scene.label === '空数组');
  assert.ok(empties.length >= 9, '应有多个模板的空数组场景');
  assert.equal(new Set(empties.map(scene => scene.id)).size, empties.length);
  assert.equal(new Set(empties.map(scene => scene.moduleKey)).size, empties.length);
  for (const scene of empties)
    assert.ok(scene.id.endsWith(':empty') || scene.id.endsWith(':empty-days'));
  const ids = scenarios.map(scene => scene.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('场景审计能发现未映射、未知模块、失效引用与重复映射', () => {
  const { scenarios } = regressionCatalog();
  const cloned = () => JSON.parse(JSON.stringify(scenarios));
  const kindsOf = rows => new Set(auditScenarios({ scenarios: rows }).map(issue => issue.kind));
  const dropped = cloned();
  dropped.pop();
  assert.ok(kindsOf(dropped).has('unmapped'));
  const unknown = cloned();
  unknown.push({
    ...unknown[0],
    id: 'component:no-such-kind:x',
    moduleId: 'component:no-such-kind',
    moduleKind: 'component',
    moduleKey: 'no-such-kind'
  });
  assert.ok(kindsOf(unknown).has('unknown-module'));
  const broken = cloned();
  broken[0].checks = broken[0].checks.map(check => ({ ...check, caseId: 'no-such-case' }));
  assert.ok(kindsOf(broken).has('unmapped'));
  assert.ok(kindsOf(broken).has('missing-case'));
  const duplicated = cloned();
  duplicated.push({ ...duplicated[1], id: 'template:comment-cards:dup' });
  assert.ok(kindsOf(duplicated).has('duplicate-case'));
  const doubled = cloned();
  doubled.push(doubled[0]);
  assert.ok(kindsOf(doubled).has('duplicate-id'));
  assert.ok(kindsOf(doubled).has('duplicate-check'));
  const blank = cloned();
  blank[0].checks = [];
  assert.ok(kindsOf(blank).has('empty-check'));
});

test('用户流程不进组件，工作台与纯视觉模板都能从目录进入', () => {
  const { scenarios } = regressionCatalog();
  const flowIds = new Set(
    INTERACTION_CASES.filter(item => item.mode === 'flow').map(item => item.id)
  );
  for (const scene of scenarios) {
    for (const check of scene.checks) {
      if (scene.moduleKind === 'flow') assert.ok(flowIds.has(check.caseId));
      else assert.ok(!flowIds.has(check.caseId), '流程混入非流程模块：' + check.caseId);
    }
  }
  const workbenchScene = scenarios.find(scene => scene.moduleKey === 'workbench');
  assert.ok(workbenchScene, '模板切换用例丢失');
  assert.ok(workbenchScene.checks.some(check => check.caseId === 'template-switch'));
  const templates = new Set(
    VISUAL_CASES.filter(def => def.template !== undefined).map(def => def.template)
  );
  for (const template of templates)
    assert.ok(
      scenarios.some(scene => scene.moduleKind === 'template' && scene.moduleKey === template),
      '模板没有场景：' + template
    );
  const visualOnly = scenarios.filter(
    scene => scene.checks.length > 0 && scene.checks.every(check => check.kind === 'visual')
  );
  assert.ok(visualOnly.length > 0, '只有静态视觉检查的场景应保留');
});

test('场景执行共用一份去重计划，视觉用例只跑一次', () => {
  const { scenarios } = regressionCatalog();
  const normal = scenarios.find(scene => scene.id === 'template:comment-cards:default');
  assert.ok(normal);
  const plan = planChecks(normal.checks);
  assert.deepEqual(plan.visualIds, ['template-comment-cards@default']);
  assert.deepEqual(plan.interactionIds, ['link-comment-cards']);
  const full = planChecks(scenarios.flatMap(scene => scene.checks));
  assert.equal(new Set(full.visualIds).size, full.visualIds.length);
  assert.equal(new Set(full.interactionIds).size, full.interactionIds.length);
  assert.equal(
    full.visualIds.length,
    VISUAL_CASES.filter(def => def.component !== 'SelfCheck').length
  );
  assert.equal(full.interactionIds.length, INTERACTION_CASES.length);
});

test('断言与视觉结论独立，缺基线与执行失败都算阻塞', () => {
  const checkOf = (kind, caseId = 'template-comment-cards@default') => ({
    id: caseId + '#' + kind,
    kind,
    caseId,
    title: 't',
    source: 'sample',
    steps: []
  });
  const run = patch => ({
    caseId: 'template-comment-cards@default',
    runId: '20261214-000000-aaaa',
    at: 1,
    status: 'pass',
    visualStatus: 'pass',
    durationMs: 10,
    scale: 2,
    expected: 'match',
    steps: [],
    ...patch
  });
  const failAssert = [{ selector: '.vCmtCard', ok: false, expected: '3 个', actual: '2 个' }];
  const passAssert = [{ selector: '.vCmtCard', ok: true, expected: '3 个', actual: '3 个' }];
  const both = run({ status: 'error', assertions: failAssert });
  const assertionFail = visualCheckResult(checkOf('assertion'), both, 1);
  assert.equal(assertionFail.status, 'fail');
  assert.match(assertionFail.message, /期望 3 个，实际 2 个/);
  assert.equal(visualCheckResult(checkOf('visual'), both, 1).status, 'ok');
  const changed = run({ visualStatus: 'changed', diffRatio: 0.014, assertions: passAssert });
  assert.equal(visualCheckResult(checkOf('assertion'), changed, 1).status, 'ok');
  const visualFail = visualCheckResult(checkOf('visual'), changed, 1);
  assert.equal(visualFail.status, 'fail');
  assert.match(visualFail.message, /1\.40%/);
  assert.equal(
    visualCheckResult(checkOf('visual'), run({ visualStatus: 'missing' }), 1).status,
    'blocked'
  );
  assert.equal(
    visualCheckResult(checkOf('assertion'), run({ status: 'error', visualStatus: undefined }), 1)
      .status,
    'blocked'
  );
  const failed = message => ({ id: 'x', ok: false, ms: 1, steps: [], message });
  assert.equal(
    interactionCheckResult(checkOf('interaction', 'x'), failed('BGM_NETWORK_ERROR'), 1).status,
    'blocked'
  );
  assert.equal(
    interactionCheckResult(checkOf('interaction', 'x'), failed('第一步失败'), 1).status,
    'fail'
  );
  assert.equal(
    interactionCheckResult(checkOf('interaction', 'x'), { id: 'x', ok: true, ms: 1, steps: [] }, 1)
      .status,
    'ok'
  );
});

test('单次执行入口失败时不写批次报告', async () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-regression-run-'));
  process.env.BGM_VISUAL_ROOT = root;
  const before = listReports().length;
  await assert.rejects(() =>
    runRegressionChecks([], { origin: 'http://127.0.0.1:1', timeoutMs: 1 })
  );
  assert.equal(listReports().length, before);
  delete process.env.BGM_VISUAL_ROOT;
});

test('像素比对夹具：相同图为 0，改动区域能定位', () => {
  const size = 20;
  const blank = () => {
    const data = new Uint8Array(size * size * 4);
    for (let index = 0; index < size * size; index += 1) {
      data[index * 4] = 200;
      data[index * 4 + 1] = 200;
      data[index * 4 + 2] = 200;
      data[index * 4 + 3] = 255;
    }
    return data;
  };
  const paint = (x, y) => {
    const at = (y * size + x) * 4;
    return { at };
  };
  const baseline = { width: size, height: size, data: blank() };
  const same = { width: size, height: size, data: blank() };
  const changedData = blank();
  for (let y = 5; y < 10; y += 1)
    for (let x = 5; x < 10; x += 1) {
      const { at } = paint(x, y);
      changedData[at] = 20;
      changedData[at + 1] = 20;
      changedData[at + 2] = 20;
    }
  const changed = { width: size, height: size, data: changedData };
  const zero = diffBitmaps(baseline, same, 0.2);
  assert.equal(zero.diffPixels, 0);
  assert.equal(zero.diffRatio, 0);
  const moved = diffBitmaps(baseline, changed, 0.2);
  assert.ok(moved.diffPixels > 0);
  assert.equal(moved.diffPixels, 25);
  assert.ok(Math.abs(moved.diffRatio - 25 / 400) < 1e-9);
  const redAt = (x, y) => {
    const at = (y * moved.width + x) * 4;
    return moved.image.data[at] > 200 && moved.image.data[at + 1] < 100;
  };
  assert.ok(redAt(6, 6), '改动区域应标红');
  assert.ok(!redAt(1, 1), '未改动区域不应标红');
  const roundTrip = decodePng(encodePng(baseline));
  assert.deepEqual([...roundTrip.data], [...baseline.data]);
});

test('全量报告替身：部分失败也落一份，已完成结果原样保留', () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-report-'));
  process.env.BGM_VISUAL_ROOT = root;
  try {
    const report = {
      summary: {
        id: newReportId(),
        at: 1,
        durationMs: 2,
        total: 4,
        passed: 1,
        failed: 1,
        blocked: 0
      },
      rows: [
        {
          caseId: 'a',
          category: 'mock',
          groupId: 'comment-cards',
          label: 'a',
          status: 'ok',
          ms: 1,
          at: 1,
          steps: []
        },
        {
          caseId: 'b',
          category: 'visual',
          groupId: 'comment-cards',
          label: 'b',
          status: 'fail',
          ms: 1,
          at: 1,
          steps: [],
          message: '尺寸变化'
        },
        {
          caseId: 'c',
          category: 'live',
          groupId: 'subject_search',
          label: 'c',
          status: 'todo',
          ms: 0,
          at: 1,
          steps: []
        },
        {
          caseId: 'd',
          category: 'flow',
          groupId: 'flow-search',
          label: 'd',
          status: 'todo',
          ms: 0,
          at: 1,
          steps: []
        }
      ]
    };
    writeReport(report);
    assert.equal(listReports().length, 1);
    const back = readReport(report.summary.id);
    assert.equal(back.rows.length, 4);
    assert.equal(back.rows.filter(row => row.status === 'todo').length, 2);
    assert.equal(back.summary.failed, 1);
  } finally {
    delete process.env.BGM_VISUAL_ROOT;
  }
});

test('从登记表移除执行器后必要范围和场景身份仍然保留', async () => {
  const { inventory } = await import('../dist/src/utils/web/regression/inventory.js');
  const { cases, rules, scenarios } = regressionCatalog();
  const key = 'replay-calendar-empty';
  const missing = inventory(cases.filter(item => item.id !== key));
  assert.deepEqual(
    missing.map(({ id, objectId, scenario }) => [id, objectId, scenario]),
    rules.map(({ id, objectId, scenario }) => [id, objectId, scenario])
  );
  assert.deepEqual(missing.find(rule => rule.id === 'calendar.empty').caseIds, []);
  assert.deepEqual(rules.find(rule => rule.id === 'calendar.empty').caseIds, [key]);
  const index = new Map(
    scenarios.flatMap(scene => scene.checks.map(check => [check.caseId, scene.id]))
  );
  for (const rule of rules)
    for (const id of rule.caseIds)
      assert.equal(index.get(id), rule.objectId + ':' + rule.scenario, id);
  assert.deepEqual(
    new Set(rules.flatMap(rule => rule.caseIds)),
    new Set(cases.map(item => item.id))
  );
});

test('错误恢复覆盖全部结果，空集合只用于列表、放送和资源', () => {
  const { cases } = regressionCatalog();
  for (const key of Object.keys(REGRESSION_INPUTS)) {
    const ids = cases
      .filter(item => item.category === 'replay' && item.groupId === key)
      .map(item => item.id);
    assert.ok(ids.includes('replay-' + key + '-error'));
    assert.equal(ids.includes('replay-' + key + '-empty'), !key.endsWith('_details'));
  }
});

test('本地媒体场景只在隔离主页运行，文件与续播规则可单独追踪', () => {
  const { rules, scenarios } = regressionCatalog();
  for (const group of ['library', 'player']) {
    const entries = INTERACTION_CASES.filter(item => item.page === group);
    assert.ok(entries.length > 0);
    for (const entry of entries) {
      assert.equal(entry.path, '/');
      assert.equal(entry.mode, undefined);
      assert.equal(entry.steps.length, 1);
      assert.equal(entry.steps[0].kind, 'media');
      assert.equal(entry.id, 'local-' + entry.steps[0].action);
      const scene = scenarios.find(item => item.id === 'page:' + group + ':' + entry.id);
      assert.deepEqual(scene.sources, ['sample']);
      assert.deepEqual(
        scene.checks.map(check => check.id),
        [entry.id + '#interaction']
      );
    }
  }
  for (const key of ['library.delete', 'library.batch', 'player.resume', 'player.bounds'])
    assert.deepEqual(rules.find(rule => rule.id === key).caseIds, [
      'local-' + key.replace('.', '-')
    ]);
});
