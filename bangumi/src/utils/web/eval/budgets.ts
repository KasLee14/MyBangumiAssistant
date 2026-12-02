/**
 * 指标验收
 *
 * 职责：把用例预算与若干轮的指标比成验收表，并给出中文名。
 * 边界：只聚合宿主算好的分段指标，不重算思考与工具区间。
 */
import type { EvalBudgets, EvalMetricKey, EvalMetricRowView, TurnMetricsView } from '@bgm/contract';

/** 指标键的中文名：浏览器直接显示，不在前端维护第二份映射 */
export const METRIC_LABELS: Readonly<Record<EvalMetricKey, string>> = {
  totalMs: '总耗时',
  thinkingMs: '思考耗时',
  toolMs: '工具耗时',
  toolCalls: '工具调用',
  steps: '步骤数',
  firstTokenMs: '首 token',
};

/** 需要合计的键：耗时与计数都直接相加 */
type SummedKey = Exclude<EvalMetricKey, 'firstTokenMs'>;

/** 合计口径：耗时与计数求和，首 token 取均值 */
function aggregate(turns: readonly TurnMetricsView[], key: EvalMetricKey): number | null {
  if (turns.length === 0) return null;
  if (key === 'firstTokenMs') {
    const samples = turns
      .map(turn => turn.firstTokenMs)
      .filter((value): value is number => value !== null);
    if (samples.length === 0) return null;
    return Math.round(samples.reduce((sum, value) => sum + value, 0) / samples.length);
  }
  const summed = key as SummedKey;
  return turns.reduce((total, turn) => total + turn[summed], 0);
}

/**
 * 生成验收表。
 *
 * 没有写预算的指标也列出来，`limit` 为 null、恒判达标——先让数字可见，再决定要不要设标准。
 */
export function budgetRows(
  budgets: EvalBudgets | undefined,
  turns: readonly TurnMetricsView[],
): EvalMetricRowView[] {
  return (Object.keys(METRIC_LABELS) as EvalMetricKey[]).map(key => {
    const limit = budgets?.[key] ?? null;
    const actual = aggregate(turns, key);
    return {
      key,
      label: METRIC_LABELS[key],
      limit,
      actual,
      ok: limit === null || actual === null ? true : actual <= limit,
    };
  });
}
