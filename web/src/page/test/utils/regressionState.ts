/**
 * 回归状态派生
 *
 * 职责：检查项结果合并、场景状态、统计与比例条百分比。
 * 边界：纯函数，不执行、不取数、不依赖视图注册表。
 */
import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionResultView,
  RegressionScenarioView,
  RegressionStatus
} from '@bgm/contract';

/** 场景状态：失败优先，其次阻塞、未运行，全部通过才算通过 */
export function scenarioStatus(statuses: readonly RegressionStatus[]): RegressionStatus {
  if (statuses.includes('fail')) return 'fail';
  if (statuses.includes('blocked')) return 'blocked';
  if (statuses.length === 0 || statuses.includes('todo')) return 'todo';
  return 'ok';
}

/** 单个检查项结果：本次优先，其次持久化结果 */
export function resultOfCheck(
  check: RegressionCheckView,
  live: ReadonlyMap<string, RegressionCheckResultView>,
  stored: readonly RegressionCheckResultView[]
): RegressionCheckResultView | undefined {
  const fresh = live.get(check.id);
  const saved = stored.find(item => item.checkId === check.id);
  if (fresh === undefined) return saved;
  if (saved === undefined) return fresh;
  return fresh.at >= saved.at ? fresh : saved;
}

/** 一个场景的检查项结论 */
export function checkResultsOf(
  scene: RegressionScenarioView,
  live: ReadonlyMap<string, RegressionCheckResultView>,
  stored: readonly RegressionCheckResultView[]
): (RegressionCheckResultView | undefined)[] {
  return scene.checks.map(check => resultOfCheck(check, live, stored));
}

/** 一个场景的状态 */
export function sceneStatusOf(
  scene: RegressionScenarioView,
  live: ReadonlyMap<string, RegressionCheckResultView>,
  stored: readonly RegressionCheckResultView[]
): RegressionStatus {
  return scenarioStatus(
    checkResultsOf(scene, live, stored).map(result => result?.status ?? 'todo')
  );
}

/** 场景统计 */
export interface ScenarioCounts {
  /** 总数 */
  all: number;
  /** 通过 */
  ok: number;
  /** 失败 */
  fail: number;
  /** 阻塞 */
  blocked: number;
  /** 未运行 */
  todo: number;
}

/** 按状态计数 */
export function countScenes(
  scenes: readonly RegressionScenarioView[],
  statusOf: (scene: RegressionScenarioView) => RegressionStatus
): ScenarioCounts {
  const counts: ScenarioCounts = { all: scenes.length, ok: 0, fail: 0, blocked: 0, todo: 0 };
  for (const scene of scenes) counts[statusOf(scene)] += 1;
  return counts;
}

/** 比例条百分比：通过绿、失败红，其余留灰底 */
export function ratioOf(statuses: readonly RegressionStatus[]): { pass: string; fail: string } {
  const total = statuses.length;
  if (total === 0) return { pass: '0%', fail: '0%' };
  const pass = statuses.filter(item => item === 'ok').length;
  const fail = statuses.filter(item => item === 'fail').length;
  return { pass: (pass / total) * 100 + '%', fail: (fail / total) * 100 + '%' };
}

/** 历史报告行转一条检查项结果；旧报告没有视觉产物时按整行结论 */
export function archiveResultOf(
  check: RegressionCheckView,
  row: RegressionResultView
): RegressionCheckResultView | undefined {
  if (row.caseId !== check.caseId) return undefined;
  let status: RegressionStatus = row.status;
  if (check.kind === 'visual' && row.visual?.visualStatus !== undefined) {
    status =
      row.visual.visualStatus === 'pass'
        ? 'ok'
        : row.visual.visualStatus === 'changed' || row.visual.visualStatus === 'orphan'
          ? 'fail'
          : 'blocked';
  }
  return {
    checkId: check.id,
    caseId: check.caseId,
    kind: check.kind,
    status,
    ms: row.ms,
    at: row.at,
    ...(row.message === undefined ? {} : { message: row.message }),
    steps: row.steps,
    ...(row.visual === undefined ? {} : { visual: row.visual })
  };
}

/** 一条业务步骤的失败事实：按检查类别落到对应步骤 */
export function stepFailureOf(
  check: RegressionCheckView,
  index: number,
  result: RegressionCheckResultView | undefined
): string | undefined {
  if (result === undefined) return undefined;
  if (check.kind === 'assertion') return index === 0 ? result.message : undefined;
  if (check.kind === 'visual') return index === check.steps.length - 1 ? result.message : undefined;
  const failedIndex = result.steps.findIndex(step => !step.ok);
  if (failedIndex < 0) return undefined;
  const end = check.steps[index]?.detailAt ?? Math.min(index, result.steps.length - 1);
  const start = index === 0 ? 0 : (check.steps[index - 1]?.detailAt ?? index - 1) + 1;
  if (failedIndex < start || failedIndex > end) return undefined;
  const failed = result.steps[failedIndex];
  return failed === undefined ? undefined : failed.label + '：' + failed.detail;
}
