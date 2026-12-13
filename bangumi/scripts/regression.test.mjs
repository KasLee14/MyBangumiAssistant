import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { REGRESSION_INPUTS } from '@bgm/contract';

import { audit } from '../../.agents/skills/regression-testing/scripts/audit.mjs';
import { verifyTurn } from '../dist/src/utils/web/interaction/flow.js';
import { blocked } from '../dist/src/utils/web/interaction/history.js';
import { INTERACTION_CASES, interactionCatalog } from '../dist/src/utils/web/interaction/index.js';
import {
  listReports,
  newReportId,
  readReport,
  regressionCatalog,
  writeReport
} from '../dist/src/utils/web/regression/index.js';
import { VISUAL_CASES } from '../dist/src/utils/web/visual/cases.js';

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

test('ȫ���嵥��ʵ�ʵǼ�ƴ�����Ʒ��', () => {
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

test('���α��水Ŀ¼ԭ����ȡ��ֻ���������ʮ��', () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-regression-'));
  process.env.BGM_VISUAL_ROOT = root;
  const row = {
    caseId: 'replay-subject_search',
    category: 'replay',
    groupId: 'subject_search',
    label: 'subject_search �� �����ط�',
    status: 'fail',
    ms: 1234,
    at: 1,
    steps: [{ label: '�����ط�', ok: false, detail: '��������', ms: 10 }],
    message: '��Ʒ�����򲼾ֲ���'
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
