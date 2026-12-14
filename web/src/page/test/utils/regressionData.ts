/**
 * 回归数据与执行
 *
 * 职责：读目录、检查项最近结果与批次报告，发起检查项执行与全量回归。
 * 边界：只调宿主接口，不在前端判定结果或拼报告。
 */
import { useSyncExternalStore } from 'react';

import type {
  InteractionRecordView,
  RegressionCatalogView,
  RegressionCheckResultView,
  RegressionCheckRunView,
  RegressionProgressView,
  RegressionReportListView,
  RegressionReportView,
  RegressionResultsView,
  RegressionResultView
} from '@bgm/contract';

import {
  fetchRegressionCases,
  fetchRegressionProgress,
  fetchRegressionReport,
  fetchRegressionReports,
  fetchRegressionResults,
  fetchScenarioHistory,
  runFullRegression,
  runRegressionCases,
  runRegressionChecks
} from '../../../utils/api';

/** 进度轮询间隔 */
const POLL_MS = 900;

/** 目录请求只发一次 */
let catalogRequest: Promise<RegressionCatalogView> | null = null;

/** 读用例目录；同一会话内复用 */
export function loadCatalog(): Promise<RegressionCatalogView> {
  catalogRequest ??= fetchRegressionCases().catch((error: unknown) => {
    catalogRequest = null;
    throw error;
  });
  return catalogRequest;
}

/** 读最近交互结果 */
export function loadHistory(): Promise<InteractionRecordView[]> {
  return fetchScenarioHistory();
}

/** 读检查项最近结果：交互历史与视觉产物 */
export function loadResults(): Promise<RegressionResultsView> {
  return fetchRegressionResults();
}

/** 读批次报告清单 */
export function loadReports(): Promise<RegressionReportListView> {
  return fetchRegressionReports();
}

/** 读一份批次报告 */
export function loadReport(id: string): Promise<RegressionReportView> {
  return fetchRegressionReport(id);
}

/** 跑选中的原始用例并取回结果行 */
export async function runCases(ids: readonly string[]): Promise<RegressionResultView[]> {
  const view = await runRegressionCases([...ids]);
  return view.rows;
}

/** 跑选中的检查项并取回检查项结果 */
export function runChecks(ids: readonly string[]): Promise<RegressionCheckRunView> {
  return runRegressionChecks([...ids]);
}

/** 检查项结果按检查项 ID 合并，较新的覆盖较旧的 */
export function mergeResults(
  base: ReadonlyMap<string, RegressionCheckResultView>,
  rows: readonly RegressionCheckResultView[]
): Map<string, RegressionCheckResultView> {
  const next = new Map(base);
  for (const row of rows) {
    const old = next.get(row.checkId);
    if (old === undefined || row.at >= old.at) next.set(row.checkId, row);
  }
  return next;
}

/** 全量回归的界面状态 */
export interface RegressionRunView {
  /** 是否正在跑 */
  running: boolean;
  /** 宿主进度 */
  progress: RegressionProgressView | null;
  /** 最近一次结束时间；页面据它刷新 */
  finishedAt: number;
  /** 最近一次失败说明 */
  problem: string;
}

/** 当前全量回归状态 */
let state: RegressionRunView = { running: false, progress: null, finishedAt: 0, problem: '' };

/** 订阅者 */
const listeners = new Set<() => void>();

/** 广播一次状态 */
function publish(patch: Partial<RegressionRunView>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

/** 订阅全量回归状态 */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 读全量回归状态 */
function snapshot(): RegressionRunView {
  return state;
}

/** 全量回归状态：侧栏与主区共用 */
export function useRegressionRun(): RegressionRunView {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** 起一次全量回归；已有批次在跑时直接返回 null */
export async function startFullRun(): Promise<RegressionReportView | null> {
  if (state.running) return null;
  publish({
    running: true,
    problem: '',
    progress: { caseId: null, done: 0, total: 0, running: true }
  });
  const timer = setInterval(() => {
    void fetchRegressionProgress()
      .then(next => publish({ progress: next }))
      .catch(() => undefined);
  }, POLL_MS);
  try {
    const report = await runFullRegression();
    publish({ finishedAt: Date.now(), progress: null });
    return report;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    publish({ problem: message, finishedAt: Date.now(), progress: null });
    return null;
  } finally {
    clearInterval(timer);
    publish({ running: false });
  }
}
