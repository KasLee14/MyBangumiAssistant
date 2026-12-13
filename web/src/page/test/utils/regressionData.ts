/**
 * 回归数据与执行
 *
 * 职责：读用例目录、最近结果与批次报告，并推进全量回归进度。
 * 边界：只调宿主接口，不在前端判定结果或拼报告。
 */
import { useSyncExternalStore } from 'react';

import type {
  InteractionRecordView,
  RegressionCatalogView,
  RegressionProgressView,
  RegressionReportListView,
  RegressionReportView,
  RegressionResultView
} from '@bgm/contract';

import {
  fetchRegressionCases,
  fetchRegressionProgress,
  fetchRegressionReport,
  fetchRegressionReports,
  fetchScenarioHistory,
  runFullRegression,
  runRegressionCases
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

/** 读批次报告清单 */
export function loadReports(): Promise<RegressionReportListView> {
  return fetchRegressionReports();
}

/** 读一份批次报告 */
export function loadReport(id: string): Promise<RegressionReportView> {
  return fetchRegressionReport(id);
}

/** 跑选中的用例并取回结果行 */
export async function runCases(ids: readonly string[]): Promise<RegressionResultView[]> {
  const view = await runRegressionCases([...ids]);
  return view.rows;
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
