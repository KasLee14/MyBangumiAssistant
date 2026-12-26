/**
 * 回归状态派生测试
 *
 * 职责：覆盖场景状态优先级、结果合并、计数与比例条。
 * 边界：只测纯函数，不渲染页面、不执行用例。
 */
import {
  archiveResultOf,
  countScenes,
  ratioOf,
  resultOfCheck,
  scenarioStatus,
  sceneStatusOf,
  stepFailureOf
} from '@noir/test-workbench';
import { describe, expect, it } from 'vitest';

import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionResultView,
  RegressionScenarioView,
  RegressionStatus
} from '@bgm/contract';

import { previewParams, regressionParams, scenarioSample } from './workbench';

/** 造一个检查项 */
function check(kind: RegressionCheckView['kind'], caseId = 'case'): RegressionCheckView {
  return {
    id: caseId + '#' + kind,
    kind,
    caseId,
    title: '检查',
    source: 'sample',
    steps: [{ action: '展示', points: ['可见'] }]
  };
}

/** 造一个场景 */
function scene(checks: RegressionCheckView[]): RegressionScenarioView {
  return {
    id: 'component:kind:scene',
    moduleId: 'component:kind',
    moduleKind: 'component',
    moduleKey: 'kind',
    label: '场景',
    note: '',
    sources: ['sample'],
    checks,
    args: {}
  };
}

/** 造一条检查项结果 */
function result(checkId: string, status: RegressionStatus, at: number): RegressionCheckResultView {
  return { checkId, caseId: 'case', kind: 'assertion', status, ms: 0, at, steps: [] };
}

describe('场景状态优先级', () => {
  it('失败优先于阻塞、未运行和通过', () => {
    expect(scenarioStatus(['ok', 'fail'])).toBe('fail');
    expect(scenarioStatus(['blocked', 'fail', 'todo'])).toBe('fail');
  });

  it('阻塞优先于未运行与通过', () => {
    expect(scenarioStatus(['ok', 'blocked'])).toBe('blocked');
    expect(scenarioStatus(['todo', 'blocked'])).toBe('blocked');
  });

  it('部分未运行时整体未运行', () => {
    expect(scenarioStatus(['ok', 'todo'])).toBe('todo');
    expect(scenarioStatus([])).toBe('todo');
  });

  it('全部通过才通过', () => {
    expect(scenarioStatus(['ok', 'ok'])).toBe('ok');
  });
});

describe('检查项结论互相独立', () => {
  it('断言失败、视觉通过时场景仍判失败', () => {
    const assertion = check('assertion');
    const visual = check('visual');
    const live = new Map([
      [assertion.id, result(assertion.id, 'fail', 1)],
      [visual.id, result(visual.id, 'ok', 1)]
    ]);
    expect(sceneStatusOf(scene([assertion, visual]), live, [])).toBe('fail');
  });

  it('断言通过、视觉失败时场景判失败', () => {
    const assertion = check('assertion');
    const visual = check('visual');
    const stored = [result(assertion.id, 'ok', 1), result(visual.id, 'fail', 1)];
    expect(sceneStatusOf(scene([assertion, visual]), new Map(), stored)).toBe('fail');
  });

  it('两个通过、交互失败时场景判失败', () => {
    const assertion = check('assertion');
    const visual = check('visual');
    const interaction = check('interaction', 'other');
    const stored = [
      result(assertion.id, 'ok', 1),
      result(visual.id, 'ok', 1),
      result(interaction.id, 'fail', 1)
    ];
    expect(sceneStatusOf(scene([assertion, visual, interaction]), new Map(), stored)).toBe('fail');
  });

  it('一个通过、另一个未运行时整体未运行', () => {
    const assertion = check('assertion');
    const visual = check('visual');
    expect(
      sceneStatusOf(scene([assertion, visual]), new Map(), [result(assertion.id, 'ok', 1)])
    ).toBe('todo');
  });

  it('环境阻塞保留为阻塞', () => {
    const assertion = check('assertion');
    expect(sceneStatusOf(scene([assertion]), new Map(), [result(assertion.id, 'blocked', 1)])).toBe(
      'blocked'
    );
  });
});

describe('结果合并', () => {
  it('较新的本次结果覆盖旧的持久化结果', () => {
    const item = check('assertion');
    const live = new Map([[item.id, result(item.id, 'ok', 200)]]);
    expect(resultOfCheck(item, live, [result(item.id, 'fail', 100)])?.status).toBe('ok');
  });

  it('迟到的旧结果不覆盖较新的结果', () => {
    const item = check('assertion');
    const live = new Map([[item.id, result(item.id, 'fail', 100)]]);
    expect(resultOfCheck(item, live, [result(item.id, 'ok', 200)])?.status).toBe('ok');
  });

  it('没有本次结果时用持久化结果', () => {
    const item = check('assertion');
    expect(resultOfCheck(item, new Map(), [result(item.id, 'todo', 1)])?.status).toBe('todo');
  });
});

describe('统计口径', () => {
  it('一个场景多项检查里一项失败，失败场景只加一', () => {
    const scenes = [
      scene([check('assertion'), check('visual')]),
      scene([check('assertion', 'other')])
    ];
    const statusOf = (item: RegressionScenarioView): RegressionStatus =>
      item.checks.some(entry => entry.kind === 'visual') ? 'fail' : 'ok';
    const counts = countScenes(scenes, statusOf);
    expect(counts).toEqual({ all: 2, ok: 1, fail: 1, blocked: 0, todo: 0 });
  });

  it('十个场景六通过两失败两未运行时比例是 60% 与 20%', () => {
    const statuses: RegressionStatus[] = [
      ...Array.from({ length: 6 }, (): RegressionStatus => 'ok'),
      ...Array.from({ length: 2 }, (): RegressionStatus => 'fail'),
      ...Array.from({ length: 2 }, (): RegressionStatus => 'todo')
    ];
    expect(ratioOf(statuses)).toEqual({ pass: '60%', fail: '20%' });
  });

  it('空列表不产生 NaN 或 Infinity', () => {
    expect(ratioOf([])).toEqual({ pass: '0%', fail: '0%' });
  });
});

describe('历史报告兼容', () => {
  const row = (patch: Partial<RegressionResultView>): RegressionResultView => ({
    caseId: 'case',
    category: 'visual',
    groupId: 'kind',
    label: '用例',
    status: 'fail',
    ms: 10,
    at: 1,
    steps: [],
    ...patch
  });

  it('旧报告没有视觉产物时按整行结论', () => {
    const visual = check('visual');
    expect(archiveResultOf(visual, row({}))?.status).toBe('fail');
  });

  it('旧报告断言失败但视觉通过时视觉检查判通过', () => {
    const visual = check('visual');
    const archived = archiveResultOf(
      visual,
      row({
        visual: {
          caseId: 'case',
          runId: '20261214-000000-aaaa',
          status: 'error',
          visualStatus: 'pass',
          durationMs: 10,
          scale: 2,
          expected: 'match',
          steps: []
        }
      })
    );
    expect(archived?.status).toBe('ok');
  });

  it('旧报告像素失败时仍从当次断言恢复独立结论', () => {
    const archived = row({
      message: '像素不一致',
      visual: {
        caseId: 'case',
        runId: 'run',
        status: 'changed',
        visualStatus: 'changed',
        durationMs: 2,
        scale: 2,
        expected: 'match',
        steps: [],
        assertions: [{ selector: '.card', ok: true, expected: '1', actual: '1' }]
      }
    });
    expect(archiveResultOf(check('assertion'), archived)?.status).toBe('ok');
    expect(archiveResultOf(check('assertion'), archived)?.message).toBeUndefined();
    expect(archiveResultOf(check('visual'), archived)?.status).toBe('fail');
  });

  it('报告行与检查项用例不一致时不冒充', () => {
    expect(archiveResultOf(check('visual', 'other'), row({}))).toBeUndefined();
  });
});

describe('失败定位', () => {
  const toggle: RegressionCheckView = {
    id: 'comment-toggle-960#interaction',
    kind: 'interaction',
    caseId: 'comment-toggle-960',
    title: '长评展开与收起（960px）',
    source: 'sample',
    steps: [
      { action: '展示两条长评和一条短评', points: ['折叠'], detailAt: 0 },
      { action: '点击第一条长评的「展开」', points: ['完整显示'], detailAt: 2 },
      { action: '按 Enter 收起第一条长评', points: ['恢复折叠'], detailAt: 4 }
    ]
  };

  it('最后一步失败只落在第三步，前两步不显示', () => {
    const result: RegressionCheckResultView = {
      checkId: toggle.id,
      caseId: toggle.caseId,
      kind: 'interaction',
      status: 'fail',
      ms: 10,
      at: 1,
      message: '键盘收起：正文仍处于展开状态',
      steps: [
        { label: '初始两条折叠', ok: true, detail: '折叠', ms: 1 },
        { label: '展开第一条', ok: true, detail: '已点击', ms: 1 },
        { label: '正文完整且第二条仍折叠', ok: true, detail: '完整', ms: 1 },
        { label: '键盘收起', ok: false, detail: '正文仍处于展开状态', ms: 1 }
      ]
    };
    expect(stepFailureOf(toggle, 0, result)).toBeUndefined();
    expect(stepFailureOf(toggle, 1, result)).toBeUndefined();
    expect(stepFailureOf(toggle, 2, result)).toBe('键盘收起：正文仍处于展开状态');
  });

  it('断言失败落在第一步，视觉失败落在最后一步', () => {
    const assertion = check('assertion');
    const visual: RegressionCheckView = {
      ...check('visual'),
      steps: [
        { action: '展示当前场景', points: ['完整渲染'] },
        { action: '对比本次运行图和基线图', points: ['与基线一致'] }
      ]
    };
    const failed: RegressionCheckResultView = {
      checkId: assertion.id,
      caseId: 'case',
      kind: 'assertion',
      status: 'fail',
      ms: 1,
      at: 1,
      message: '断言未通过：期望 3 个，实际 2 个',
      steps: []
    };
    expect(stepFailureOf(assertion, 0, failed)).toBe('断言未通过：期望 3 个，实际 2 个');
    expect(stepFailureOf(visual, 0, failed)).toBeUndefined();
    expect(stepFailureOf(visual, 1, failed)).toBe('断言未通过：期望 3 个，实际 2 个');
  });
});

describe('工作台预设', () => {
  it('预览和回归引用同一个场景，副本编辑不会污染原始输入', () => {
    const item = scene([check('assertion')]);
    item.args = { variant: 'four' };
    const sample = { data: [1, 2, 3, 4, 5] };
    expect(scenarioSample(item, sample)).toEqual({ data: [1, 2, 3, 4] });
    expect(sample.data).toHaveLength(5);
    expect(previewParams(item).get('scene')).toBe(item.id);
    expect(regressionParams(item).get('detail')).toBe(item.id);
  });
});
