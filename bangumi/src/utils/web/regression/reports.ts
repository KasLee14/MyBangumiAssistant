/**
 * 回归批次报告存储
 *
 * 职责：落盘每次全量回归的快照，列清单、读详情并裁剪旧批次。
 * 边界：只读写文件；执行与进度由调用方推进。
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';

import type {
  RegressionProgressView,
  RegressionReportSummaryView,
  RegressionReportView
} from '@bgm/contract';

import { repoRoot } from '../visual/store.js';

/** 批次 ID 形状：时间戳加四位随机 */
const REPORT_ID = /^\d{14}-[0-9a-f]{4}$/;

/** 保留的批次数 */
const KEEP_REPORTS = 20;

/** 报告目录 */
function reportRoot(): string {
  return join(repoRoot(), 'runtime', 'interaction', 'reports');
}

/** 生成一个批次 ID */
export function newReportId(): string {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  return stamp + '-' + Math.random().toString(16).slice(2, 6);
}

/** 报告文件路径；ID 不合法时返回 null */
function reportPath(id: string): string | null {
  return REPORT_ID.test(id) ? join(reportRoot(), id + '.json') : null;
}

/** 写一份报告：先落临时文件再原子改名，最后裁到最近若干份 */
export function writeReport(report: RegressionReportView): void {
  const path = reportPath(report.summary.id);
  if (path === null) return;
  mkdirSync(reportRoot(), { recursive: true });
  const tmp = path + '.' + process.pid;
  writeFileSync(tmp, JSON.stringify(report));
  renameSync(tmp, path);
  pruneReports();
}

/** 读一份报告 */
export function readReport(id: string): RegressionReportView | undefined {
  const path = reportPath(id);
  if (path === null || !existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as RegressionReportView;
  } catch {
    return undefined;
  }
}

/** 列报告摘要：目录名即时间序，倒序返回 */
export function listReports(): RegressionReportSummaryView[] {
  if (!existsSync(reportRoot())) return [];
  return readdirSync(reportRoot())
    .filter(name => name.endsWith('.json'))
    .map(name => readReport(name.slice(0, -5))?.summary)
    .filter((item): item is RegressionReportSummaryView => item !== undefined)
    .sort((left, right) => (left.id < right.id ? 1 : -1));
}

/** 裁掉超过保留份数的旧批次 */
function pruneReports(): void {
  const ids = readdirSync(reportRoot())
    .filter(name => name.endsWith('.json'))
    .map(name => name.slice(0, -5))
    .filter(id => REPORT_ID.test(id))
    .sort();
  for (const id of ids.slice(0, Math.max(0, ids.length - KEEP_REPORTS))) {
    rmSync(join(reportRoot(), id + '.json'), { force: true });
  }
}

/** 正在跑的全量回归 */
let current: RegressionProgressView = { caseId: null, done: 0, total: 0, running: false };

/** 读进度快照 */
export function progress(): RegressionProgressView {
  return { ...current };
}

/** 开始一批全量回归；已有批次在跑时返回 false */
export function begin(total: number): boolean {
  if (current.running) return false;
  current = { caseId: null, done: 0, total, running: true };
  return true;
}

/** 推进一条用例 */
export function advance(caseId: string, done: number): void {
  current = { ...current, caseId, done };
}

/** 结束一批全量回归 */
export function settle(): void {
  current = { ...current, caseId: null, running: false };
}
