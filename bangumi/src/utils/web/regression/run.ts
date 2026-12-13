/**
 * 全量回归执行
 *
 * 职责：按品类顺序跑完交互与视觉用例，结束时落一份批次快照。
 * 边界：不审批基线；真实请求与用户流程按用例定义执行。
 */
import type {
  RegressionCaseView,
  RegressionReportSummaryView,
  RegressionReportView,
  RegressionResultView,
  RegressionStatus,
  VisualRunView
} from '@bgm/contract';

import { blocked } from '../interaction/history.js';
import {
  INTERACTION_CASES,
  runInteractionCases,
  toInteractionRun,
  type InteractionCase,
  type InteractionCaseResult,
  type InteractionRunOptions
} from '../interaction/index.js';
import {
  pickCases,
  runVisualCases,
  VISUAL_CASES,
  VISUAL_TIMEOUT_MS,
  type VisualCaseDef
} from '../visual/index.js';
import { regressionCatalog } from './catalog.js';
import { advance, begin, newReportId, settle, writeReport } from './reports.js';

/** 执行顺序：本地确定项在前，真实请求与用户流程在后 */
const CATEGORY_ORDER = ['mock', 'replay', 'visual', 'live', 'flow'] as const;

/** 一条交互结果的状态 */
function interactionStatus(result: InteractionCaseResult): RegressionStatus {
  return result.ok ? 'ok' : blocked(result.message) ? 'blocked' : 'fail';
}

/** 一条交互结果转成报告行 */
function interactionRow(
  view: RegressionCaseView,
  result: InteractionCaseResult,
  at: number
): RegressionResultView {
  return {
    caseId: view.id,
    category: view.category,
    groupId: view.groupId,
    label: view.label,
    status: interactionStatus(result),
    ms: result.ms,
    at,
    steps: toInteractionRun(result).steps,
    ...(result.message === undefined ? {} : { message: result.message })
  };
}

/** 终端着色码 */
const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');

/** 视觉失败的说明只留首行，去掉终端着色码 */
function visualMessage(run: VisualRunView): string | undefined {
  const text =
    run.message ??
    (run.diffRatio === undefined
      ? undefined
      : '差异占比 ' + (run.diffRatio * 100).toFixed(2) + '%');
  if (text === undefined) return undefined;
  return text.split('\n')[0]?.replace(ANSI, '') ?? '';
}

/** 一条视觉结果转成报告行 */
function visualRow(
  view: RegressionCaseView,
  def: VisualCaseDef,
  run: VisualRunView,
  at: number
): RegressionResultView {
  const message = visualMessage(run);
  return {
    caseId: view.id,
    category: 'visual',
    groupId: view.groupId,
    label: def.title,
    status: run.status === 'pass' ? 'ok' : 'fail',
    ms: run.durationMs,
    at,
    steps: (run.assertions ?? []).map((item, index) => ({
      label: def.assert?.[index]?.label ?? item.selector,
      ok: item.ok,
      detail: '期望 ' + item.expected + ' · 实际 ' + item.actual,
      ms: 0
    })),
    ...(message === undefined ? {} : { message })
  };
}

/** 未执行的用例占位 */
function todoRow(view: RegressionCaseView): RegressionResultView {
  return {
    caseId: view.id,
    category: view.category,
    groupId: view.groupId,
    label: view.label,
    status: 'todo',
    ms: 0,
    at: Date.now(),
    steps: []
  };
}

/** 汇总一批结果 */
function summarize(
  id: string,
  at: number,
  durationMs: number,
  rows: readonly RegressionResultView[]
): RegressionReportSummaryView {
  const count = (status: RegressionStatus): number =>
    rows.filter(row => row.status === status).length;
  return {
    id,
    at,
    durationMs,
    total: rows.length,
    passed: count('ok'),
    failed: count('fail'),
    blocked: count('blocked')
  };
}

/** 交互用例按品类取定义 */
function interactionDefs(category: string): readonly InteractionCase[] {
  return INTERACTION_CASES.filter(item => (item.mode ?? 'mock') === category);
}

/** 按 ID 跑指定用例，不落批次报告 */
export async function runRegressionCases(
  ids: readonly string[],
  options: InteractionRunOptions
): Promise<RegressionResultView[]> {
  const catalog = regressionCatalog();
  const views = ids.map(id => {
    const found = catalog.cases.find(item => item.id === id);
    if (found === undefined) throw new Error('没有这条回归用例：' + id + '。');
    return found;
  });
  if (!views.length) throw new Error('没有选中用例。');
  const rows: RegressionResultView[] = [];
  const interactions = views.filter(item => item.category !== 'visual');
  if (interactions.length) {
    const wanted = new Set(interactions.map(item => item.id));
    const results = await runInteractionCases(
      options,
      INTERACTION_CASES.filter(item => wanted.has(item.id))
    );
    for (const result of results) {
      const view = interactions.find(item => item.id === result.id);
      if (view !== undefined) rows.push(interactionRow(view, result, Date.now()));
    }
  }
  const visuals = views.filter(item => item.category === 'visual');
  if (visuals.length) {
    const defs = pickCases(visuals.map(item => item.id));
    const runs = await runVisualCases(defs, {
      origin: options.origin,
      timeoutMs: VISUAL_TIMEOUT_MS,
      reset: false,
      record: false,
      ...(options.token === undefined ? {} : { token: options.token })
    });
    for (const run of runs) {
      const view = visuals.find(item => item.id === run.caseId);
      const def = defs.find(item => item.id === run.caseId);
      if (view !== undefined && def !== undefined) rows.push(visualRow(view, def, run, Date.now()));
    }
  }
  return rows;
}

/** 跑一次全量回归并落盘；失败也保留已完成部分的快照 */
export async function runFullRegression(
  options: InteractionRunOptions
): Promise<RegressionReportView> {
  const catalog = regressionCatalog();
  const order = [...catalog.cases].sort(
    (left, right) => CATEGORY_ORDER.indexOf(left.category) - CATEGORY_ORDER.indexOf(right.category)
  );
  if (!begin(order.length)) throw new Error('已有全量回归正在执行，等它结束再试。');
  const startedAt = Date.now();
  const rows: RegressionResultView[] = [];
  const executed = { count: 0 };
  let failure = '';
  try {
    for (const category of CATEGORY_ORDER) {
      const views = order.filter(item => item.category === category);
      if (!views.length) continue;
      if (category === 'visual') {
        const defs = VISUAL_CASES.filter(def => def.component !== 'SelfCheck');
        const runs = await runVisualCases(defs, {
          origin: options.origin,
          timeoutMs: VISUAL_TIMEOUT_MS,
          reset: true,
          record: false,
          ...(options.token === undefined ? {} : { token: options.token }),
          onRun: run => {
            executed.count += 1;
            advance(run.caseId, executed.count);
          }
        });
        for (const run of runs) {
          const view = views.find(item => item.id === run.caseId);
          const def = defs.find(item => item.id === run.caseId);
          if (view !== undefined && def !== undefined)
            rows.push(visualRow(view, def, run, Date.now()));
        }
      } else {
        const results = await runInteractionCases(options, interactionDefs(category), result => {
          executed.count += 1;
          advance(result.id, executed.count);
        });
        for (const result of results) {
          const view = views.find(item => item.id === result.id);
          if (view !== undefined) rows.push(interactionRow(view, result, Date.now()));
        }
      }
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  } finally {
    settle();
  }
  for (const view of order) {
    if (!rows.some(row => row.caseId === view.id)) rows.push(todoRow(view));
  }
  const report: RegressionReportView = {
    summary: summarize(newReportId(), startedAt, Date.now() - startedAt, rows),
    rows
  };
  writeReport(report);
  if (failure !== '') throw new Error(failure);
  return report;
}
