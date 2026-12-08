/**
 * 视觉回归出口
 *
 * 职责：把用例清单、批量执行、基线批准与进度查询收在一个入口。
 * 边界：不持有 HTTP；页面地址与上限都由调用方给。
 */
import type { Browser } from 'playwright-core';

import type {
  VisualCaseView,
  VisualCatalogView,
  VisualProgressView,
  VisualRunView
} from '@bgm/contract';

import { caseOf, VISUAL_CASES, type VisualCaseDef } from './cases.js';
import {
  createBrowser,
  isLoopbackOrigin,
  runVisualCase,
  VISUAL_TIMEOUT_MS,
  type VisualRunOptions
} from './run.js';
import {
  begin,
  hasBaseline,
  latestRunOf,
  progress,
  readRunFile,
  record,
  settle,
  writeBaseline
} from './store.js';

/** 用例清单：按组件分组，并标出基线有没有建过。 */
export function visualCatalog(): VisualCatalogView {
  const groups = new Map<string, VisualCaseView[]>();
  for (const def of VISUAL_CASES) {
    const view: VisualCaseView = {
      id: def.id,
      title: def.title,
      label: def.label,
      group: def.group,
      component: def.component,
      kind: def.kind,
      case: def.case,
      shot: def.shot,
      threshold: def.threshold,
      hasBaseline: hasBaseline(def.component, def.id),
      expect: def.expect ?? 'match',
      note: def.note
    };
    const list = groups.get(def.component);
    if (list === undefined) groups.set(def.component, [view]);
    else list.push(view);
  }
  return { groups: [...groups].map(([component, cases]) => ({ component, cases })) };
}

/** 批量执行的选项：在单条选项上再加「是否清空上一批结果」。 */
export interface VisualBatchOptions extends VisualRunOptions {
  /** 是否先清空已有结果 */
  readonly reset: boolean;
  /** 只跑这些 ID；省略表示全部 */
  readonly only?: readonly string[];
}

/** 筛出要跑的用例；未知 ID 直接报错，别静默少跑。 */
export function pickCases(only: readonly string[] | undefined): readonly VisualCaseDef[] {
  if (only === undefined || only.length === 0) return VISUAL_CASES;
  const picked = only.map(id => {
    const def = caseOf(id);
    if (def === undefined) throw new Error(`没有这条视觉用例：${id}。`);
    return def;
  });
  return picked;
}

/**
 * 逐条执行并记录进度。
 *
 * 整批只启动一个浏览器，每条新建 context；每条跑完就写一次进度，浏览器那边轮询就能逐条看到结果。
 */
export async function runVisualCases(
  defs: readonly VisualCaseDef[],
  options: VisualBatchOptions
): Promise<VisualRunView[]> {
  if (defs.length === 0) return [];
  if (!begin(defs[0]?.id ?? '', options.reset))
    throw new Error('已有视觉回归正在执行，等它结束再试。');
  const runs: VisualRunView[] = [];
  let browser: Browser | undefined;
  try {
    browser = await createBrowser();
    for (const def of defs) {
      const run = await runVisualCase(def, { ...options, browser });
      record(run);
      runs.push(run);
    }
  } finally {
    await browser?.close().catch(() => {
      /* 已断开。 */
    });
    settle();
  }
  return runs;
}

/**
 * 读进度快照。
 *
 * 结果一律以磁盘为准：CLI（`run-visual.mjs`）在自己的进程里跑执行器，只把结果写成
 * `runtime/visual/<runId>/meta.json`，宿主内存里不会有它。内存只提供「是否正在跑」。
 */
export function visualProgress(options: { sessionOnly?: boolean } = {}): VisualProgressView {
  const live = progress();
  if (options.sessionOnly === true) {
    return { caseId: live.caseId, running: live.running, runs: [...live.runs] };
  }
  const runs: VisualRunView[] = [];
  for (const def of VISUAL_CASES) {
    const found = latestRunOf(def.id);
    if (found !== undefined) runs.push(found.meta);
  }
  return { caseId: live.caseId, running: live.running, runs };
}

/** 把一次执行的截图固定为该用例的基线；自检用例默认拒绝。 */
export function approveVisual(
  caseId: string,
  runId: string,
  options: { allowMismatch?: boolean } = {}
): { ok: boolean; message?: string } {
  const def = caseOf(caseId);
  if (def === undefined) return { ok: false, message: `没有这条视觉用例：${caseId}。` };
  if (def.expect === 'mismatch' && options.allowMismatch !== true) {
    return { ok: false, message: '自检用例的基线不允许在浮窗里批准。' };
  }
  const bytes = readRunFile(runId, 'actual.png');
  if (bytes === undefined)
    return { ok: false, message: `找不到这次执行的截图：${runId}/actual.png。` };
  writeBaseline(def.component, def.id, bytes);
  return { ok: true };
}

/** 用某条用例最近一次执行的结果重建基线；CLI 的 approve 走它。 */
export function approveLatest(
  caseId: string,
  options: { allowMismatch?: boolean } = {}
): { ok: boolean; message?: string } {
  const found = latestRunOf(caseId);
  if (found === undefined) return { ok: false, message: `还没有这条用例的执行记录：${caseId}。` };
  return approveVisual(caseId, found.runId, options);
}

export { isLoopbackOrigin, VISUAL_TIMEOUT_MS };
export type { VisualRunOptions };
