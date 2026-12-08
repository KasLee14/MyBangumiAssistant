/**
 * 轮次指标聚合
 *
 * 职责：把一轮的思考与工具条目合并成互斥区间，给出分段耗时。
 * 边界：只读条目；不采集事件、不写会话、不生成文案。
 */
import type {
  ToolMetricView,
  TranscriptItemView,
  TurnItemView,
  TurnMetricsView
} from '@bgm/contract';

/** 一段墙钟区间：毫秒时间戳，结束不早于开始。 */
interface Span {
  start: number;
  end: number;
}

/**
 * 区间并集长度：重叠部分只算一次。
 *
 * 思考与工具在正常时序里不重叠，但中断、重试、子调用会让区间交叠；直接求和会算出
 * 大于总时长的假数，因此这里先排序再合并。
 */
export function unionMs(spans: readonly Span[]): number {
  const ordered = spans
    .filter(span => span.end > span.start)
    .sort((left, right) => left.start - right.start);
  let total = 0;
  let cursor = Number.NEGATIVE_INFINITY;
  for (const span of ordered) {
    const start = Math.max(span.start, cursor);
    if (span.end > start) {
      total += span.end - start;
      cursor = span.end;
    }
  }
  return total;
}

/** 取某轮内某类过程条目的区间；未结束的条目截到轮次结束。 */
function spansOf(
  items: readonly TranscriptItemView[],
  turn: number,
  kind: 'reasoning' | 'tool',
  end: number
): Span[] {
  const spans: Span[] = [];
  for (const item of items) {
    if (item.kind !== kind || item.turn !== turn) continue;
    if (item.startedAt <= 0) continue;
    spans.push({ start: item.startedAt, end: item.endedAt > 0 ? item.endedAt : end });
  }
  return spans;
}

/** 按工具名聚合次数与耗时，按耗时降序。 */
function toolMetricsOf(items: readonly TranscriptItemView[], turn: number): ToolMetricView[] {
  const byName = new Map<string, ToolMetricView>();
  for (const item of items) {
    if (item.kind !== 'tool' || item.turn !== turn) continue;
    const current = byName.get(item.name);
    if (current === undefined)
      byName.set(item.name, { name: item.name, count: 1, ms: item.durationMs });
    else {
      current.count += 1;
      current.ms += item.durationMs;
    }
  }
  return [...byName.values()].sort((left, right) => right.ms - left.ms);
}

/** 各步首 token 延迟的均值；没有可用样本时为 null。 */
function firstTokenMsOf(items: readonly TranscriptItemView[], turn: number): number | null {
  const samples: number[] = [];
  for (const item of items) {
    if (item.kind !== 'assistant' || item.turn !== turn || item.timing === undefined) continue;
    const delta = item.timing.firstTokenTime - item.timing.stepStartTime;
    if (delta > 0) samples.push(delta);
  }
  if (samples.length === 0) return null;
  return Math.round(samples.reduce((sum, value) => sum + value, 0) / samples.length);
}

/**
 * 把一轮条目聚合成分段指标。
 *
 * 时间戳不全（总时长为 0，或思考与工具之和超出总时长）时 `known` 为 false：宁可让
 * 浏览器显示「—」，也不要把 0 当成「很快」。
 */
export function turnMetrics(
  items: readonly TranscriptItemView[],
  turn: TurnItemView
): TurnMetricsView {
  const end = turn.endedAt > 0 ? turn.endedAt : Date.now();
  const totalMs = turn.startedAt > 0 ? Math.max(0, end - turn.startedAt) : 0;
  const thinkingMs = unionMs(spansOf(items, turn.turn, 'reasoning', end));
  const toolMs = unionMs(spansOf(items, turn.turn, 'tool', end));
  const tools = toolMetricsOf(items, turn.turn);
  return {
    totalMs,
    thinkingMs,
    toolMs,
    modelMs: Math.max(0, totalMs - thinkingMs - toolMs),
    steps: turn.messageCount,
    toolCalls: turn.toolCallCount,
    firstTokenMs: firstTokenMsOf(items, turn.turn),
    slowestTool: tools[0] ?? null,
    tools,
    known: totalMs > 0 && thinkingMs + toolMs <= totalMs + 100
  };
}
