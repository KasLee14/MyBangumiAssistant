/**
 * 回归执行
 *
 * 职责：按用例或检查项跑交互与视觉，结束时按需落批次快照。
 * 边界：不审批基线；单次执行只返回结果，不写批次报告。
 */
import type {
  RegressionCaseView,
  RegressionCatalogView,
  RegressionCheckResultView,
  RegressionCheckRunView,
  RegressionCheckView,
  RegressionReportSummaryView,
  RegressionReportView,
  RegressionResultView,
  RegressionStatus,
  VisualRunView
} from '@bgm/contract';

import { createBrowser } from '../browser.js';
import { blocked } from '../interaction/history.js';
import {
  INTERACTION_CASES,
  runInteractionCases,
  toInteractionRun,
  type InteractionCase,
  type InteractionCaseResult,
  type InteractionRunOptions
} from '../interaction/index.js';
import { caseOf } from '../visual/cases.js';
import {
  pickCases,
  runVisualCases,
  VISUAL_CASES,
  VISUAL_TIMEOUT_MS,
  type VisualCaseDef
} from '../visual/index.js';
import { executeVisualCase } from '../visual/run.js';
import { writeRunMeta } from '../visual/store.js';
import { regressionCatalog } from './catalog.js';
import { interactionCheckResult, visualCheckResult } from './checks.js';
import { advance, begin, newReportId, settle, writeReport } from './reports.js';

/** 执行顺序：本地确定项在前，真实请求与用户流程在后 */
const CATEGORY_ORDER = ['mock', 'replay', 'visual', 'live', 'flow'] as const;

/** 用例到场景与检查项的索引 */
interface CaseMapping {
  /** 场景 ID */
  scenarioId: string;
  scene: RegressionCatalogView['scenarios'][number];
  /** 检查项 ID */
  checkIds: string[];
}

/** 建用例映射 */
function mappingOf(catalog: RegressionCatalogView): Map<string, CaseMapping> {
  const map = new Map<string, CaseMapping>();
  for (const scene of catalog.scenarios) {
    for (const check of scene.checks) {
      const found = map.get(check.caseId);
      if (found === undefined) {
        map.set(check.caseId, { scene, scenarioId: scene.id, checkIds: [check.id] });
      } else {
        found.checkIds.push(check.id);
      }
    }
  }
  return map;
}

/** 一条交互结果的状态 */
function interactionStatus(result: InteractionCaseResult): RegressionStatus {
  return result.ok ? 'ok' : blocked(result.message) ? 'blocked' : 'fail';
}

/** 一条交互结果转成报告行 */
function interactionRow(
  view: RegressionCaseView,
  result: InteractionCaseResult,
  at: number,
  mapping: CaseMapping | undefined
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
    ...(result.message === undefined ? {} : { message: result.message }),
    ...(mapping === undefined
      ? {}
      : {
          scene: {
            ...mapping.scene,
            checks: mapping.scene.checks.filter(check => check.caseId === view.id)
          },
          scenarioId: mapping.scenarioId,
          checkIds: [...mapping.checkIds]
        })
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
  at: number,
  mapping: CaseMapping | undefined
): RegressionResultView {
  const message = visualMessage(run);
  return {
    caseId: view.id,
    category: 'visual',
    groupId: view.groupId,
    label: def.title,
    status:
      run.status === 'pass'
        ? 'ok'
        : run.assertions?.some(item => !item.ok)
          ? 'fail'
          : run.status === 'missing' || run.status === 'error'
            ? 'blocked'
            : 'fail',
    ms: run.durationMs,
    at,
    steps: (run.assertions ?? []).map((item, index) => ({
      label: def.assert?.[index]?.label ?? item.selector,
      ok: item.ok,
      detail: '期望 ' + item.expected + ' · 实际 ' + item.actual,
      ms: 0
    })),
    ...(message === undefined ? {} : { message }),
    ...(mapping === undefined
      ? {}
      : {
          scene: {
            ...mapping.scene,
            checks: mapping.scene.checks.filter(check => check.caseId === view.id)
          },
          scenarioId: mapping.scenarioId,
          checkIds: [...mapping.checkIds]
        }),
    visual: run
  };
}

/** 未执行的用例占位 */
function todoRow(view: RegressionCaseView, mapping: CaseMapping | undefined): RegressionResultView {
  return {
    caseId: view.id,
    category: view.category,
    groupId: view.groupId,
    label: view.label,
    status: 'todo',
    ms: 0,
    at: Date.now(),
    steps: [],
    ...(mapping === undefined
      ? {}
      : {
          scene: {
            ...mapping.scene,
            checks: mapping.scene.checks.filter(check => check.caseId === view.id)
          },
          scenarioId: mapping.scenarioId,
          checkIds: [...mapping.checkIds]
        })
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
  const mapping = mappingOf(catalog);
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
      if (view !== undefined)
        rows.push(interactionRow(view, result, Date.now(), mapping.get(view.id)));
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
      if (view !== undefined && def !== undefined)
        rows.push(visualRow(view, def, run, Date.now(), mapping.get(view.id)));
    }
  }
  return rows;
}

/** 按检查项 ID 取检查项 */
function checksOf(catalog: RegressionCatalogView, ids: readonly string[]): RegressionCheckView[] {
  const index = new Map<string, RegressionCheckView>();
  for (const scene of catalog.scenarios)
    for (const check of scene.checks) index.set(check.id, check);
  return ids.map(id => {
    const found = index.get(id);
    if (found === undefined) throw new Error('没有这个检查项：' + id + '。');
    return found;
  });
}

/** 一次执行的原始用例计划 */
export interface RegressionPlan {
  /** 交互用例 ID，按首次出现排序 */
  interactionIds: string[];
  /** 视觉用例 ID，按首次出现排序 */
  visualIds: string[];
}

/** 按检查项建执行计划：同一原始用例只跑一次 */
export function planChecks(checks: readonly RegressionCheckView[]): RegressionPlan {
  const interactionIds: string[] = [];
  const visualIds: string[] = [];
  for (const check of checks) {
    const list = caseOf(check.caseId) === undefined ? interactionIds : visualIds;
    if (!list.includes(check.caseId)) list.push(check.caseId);
  }
  return { interactionIds, visualIds };
}

/**
 * 只跑选中的检查项。
 *
 * 同一原始用例在一次计划里只执行一次；视觉用例的断言与视觉检查共享同一次截图。
 */
export async function runRegressionChecks(
  checkIds: readonly string[],
  options: InteractionRunOptions
): Promise<RegressionCheckRunView> {
  const catalog = regressionCatalog();
  const picked = checksOf(catalog, [...new Set(checkIds)]);
  if (!picked.length) throw new Error('没有选中检查项。');
  const visualChecks = picked.filter(check => caseOf(check.caseId) !== undefined);
  const interactionChecks = picked.filter(check => caseOf(check.caseId) === undefined);
  const { interactionIds, visualIds } = planChecks(picked);
  const results: RegressionCheckResultView[] = [];
  const cases: string[] = [];
  if (interactionIds.length) {
    const defs = interactionIds.map(id => {
      const found = INTERACTION_CASES.find(item => item.id === id);
      if (found === undefined) throw new Error('没有这条交互用例：' + id + '。');
      return found;
    });
    cases.push(...interactionIds);
    const runs = await runInteractionCases(options, defs);
    for (const result of runs) {
      const at = Date.now();
      for (const check of interactionChecks.filter(item => item.caseId === result.id))
        results.push(interactionCheckResult(check, result, at));
    }
  }
  if (visualIds.length) {
    cases.push(...visualIds);
    const defs = visualIds.map(id => {
      const found = caseOf(id);
      if (found === undefined) throw new Error('没有这条视觉用例：' + id + '。');
      return found;
    });
    const mapping = mappingOf(catalog);
    const pickedPerCase = new Map<string, number>();
    for (const check of visualChecks)
      pickedPerCase.set(check.caseId, (pickedPerCase.get(check.caseId) ?? 0) + 1);
    const browser = await createBrowser();
    try {
      for (const def of defs) {
        const run = await executeVisualCase(def, { ...options, browser });
        const at = run.at ?? Date.now();
        for (const check of visualChecks.filter(item => item.caseId === def.id))
          results.push(visualCheckResult(check, run, at));
        const total = mapping.get(def.id)?.checkIds.length ?? 0;
        if ((pickedPerCase.get(def.id) ?? 0) >= total) writeRunMeta(run.runId, run);
      }
    } finally {
      await browser.close().catch(() => undefined);
    }
  }
  return { results, cases };
}

/** 跑一次全量回归并落盘；失败也保留已完成部分的快照 */
export async function runFullRegression(
  options: InteractionRunOptions
): Promise<RegressionReportView> {
  const catalog = regressionCatalog();
  const mapping = mappingOf(catalog);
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
        await runVisualCases(defs, {
          origin: options.origin,
          timeoutMs: VISUAL_TIMEOUT_MS,
          reset: true,
          record: false,
          ...(options.token === undefined ? {} : { token: options.token }),
          onRun: run => {
            executed.count += 1;
            advance(run.caseId, executed.count);
            const view = views.find(item => item.id === run.caseId);
            const def = defs.find(item => item.id === run.caseId);
            if (view !== undefined && def !== undefined)
              rows.push(visualRow(view, def, run, Date.now(), mapping.get(view.id)));
          }
        });
      } else {
        await runInteractionCases(options, interactionDefs(category), result => {
          executed.count += 1;
          advance(result.id, executed.count);
          const view = views.find(item => item.id === result.id);
          if (view !== undefined)
            rows.push(interactionRow(view, result, Date.now(), mapping.get(view.id)));
        });
      }
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  } finally {
    settle();
  }
  for (const view of order) {
    if (!rows.some(row => row.caseId === view.id)) rows.push(todoRow(view, mapping.get(view.id)));
  }
  const report: RegressionReportView = {
    summary: summarize(newReportId(), startedAt, Date.now() - startedAt, rows),
    rows
  };
  writeReport(report);
  if (failure !== '') throw new Error(failure);
  return report;
}
