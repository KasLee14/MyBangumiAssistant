/**
 * 回归最近结果
 *
 * 职责：把交互历史与视觉产物恢复成检查项级结论。
 * 边界：只读历史与磁盘；不执行、不改旧结果。
 */
import { existsSync, readdirSync } from 'node:fs';

import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionStatus,
  VisualRunView
} from '@bgm/contract';

import { history } from '../interaction/history.js';
import { VISUAL_CASES } from '../visual/index.js';
import { readRunMeta, runRoot } from '../visual/store.js';
import { regressionCatalog } from './catalog.js';
import { visualCheckResult } from './checks.js';

/** 用例到检查项的索引 */
function checksByCase(): Map<string, RegressionCheckView[]> {
  const map = new Map<string, RegressionCheckView[]>();
  for (const scene of regressionCatalog().scenarios) {
    for (const check of scene.checks) {
      const list = map.get(check.caseId) ?? [];
      list.push(check);
      map.set(check.caseId, list);
    }
  }
  return map;
}

/** 每个用例最近一次执行：只扫一遍产物目录 */
function latestRuns(): Map<string, VisualRunView> {
  const map = new Map<string, VisualRunView>();
  const root = runRoot();
  if (!existsSync(root)) return map;
  for (const name of readdirSync(root)) {
    const meta = readRunMeta(name);
    if (meta === undefined) continue;
    const old = map.get(meta.caseId);
    if (old === undefined || (meta.at ?? 0) >= (old.at ?? 0)) map.set(meta.caseId, meta);
  }
  return map;
}

/** 最近一次检查项结果：交互看历史，视觉看磁盘产物 */
export function regressionResults(): RegressionCheckResultView[] {
  const byCase = checksByCase();
  const latest = new Map<string, RegressionCheckResultView>();
  const put = (row: RegressionCheckResultView): void => {
    const old = latest.get(row.checkId);
    if (old === undefined || row.at >= old.at) latest.set(row.checkId, row);
  };
  for (const record of history()) {
    const checks = byCase.get(record.caseId);
    if (checks === undefined) continue;
    const status: RegressionStatus = record.ok ? 'ok' : record.blocked ? 'blocked' : 'fail';
    for (const check of checks) {
      put({
        checkId: check.id,
        caseId: check.caseId,
        kind: check.kind,
        status,
        ms: record.ms,
        at: record.at,
        ...(record.message === undefined ? {} : { message: record.message }),
        steps: record.steps
      });
    }
  }
  const runs = latestRuns();
  for (const def of VISUAL_CASES) {
    if (def.component === 'SelfCheck') continue;
    const checks = byCase.get(def.id);
    if (checks === undefined) continue;
    const run = runs.get(def.id);
    if (run === undefined) continue;
    const at = run.at ?? 0;
    for (const check of checks) put(visualCheckResult(check, run, at));
  }
  return [...latest.values()];
}
