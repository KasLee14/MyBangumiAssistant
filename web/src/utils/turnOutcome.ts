/**
 * 轮次收尾判定
 *
 * 职责：从一轮的元数据、工具与正文推导收尾状态与提示。
 * 边界：不渲染界面，也不改写条目。
 */
import type { ToolItemView } from '../types/protocol';
import type { TurnGroup } from '../types/turns';

/** 一轮的收尾状态 */
export type TurnOutcomeKind = 'open' | 'completed' | 'aborted' | 'error' | 'partial' | 'empty';

/** 一轮的收尾结论 */
export interface TurnOutcome {
  /** 收尾状态 */
  kind: TurnOutcomeKind;
  /** 已用毫秒数 */
  elapsedMs: number;
  /** 给用户看的一句话；null 表示无需提示 */
  message: string | null;
  /** 重试按钮文字；null 表示不提供 */
  retryLabel: string | null;
  /** 是否只把原问题放回输入框 */
  editOnly: boolean;
}

/** 判断工具结果是否为零条 */
function zeroResult(item: ToolItemView): boolean {
  const raw = item.result?.data;
  if (typeof raw !== 'object' || raw === null) return false;
  const data = raw as { page?: unknown; data?: unknown };
  const page = data.page;
  if (typeof page === 'object' && page !== null) {
    const returned = (page as { returnedCount?: unknown }).returnedCount;
    if (typeof returned === 'number') return returned === 0;
  }
  return Array.isArray(data.data) && data.data.length === 0;
}

/** 正文里是否有展示标记 */
function hasShowMarker(turn: TurnGroup): boolean {
  return turn.body.some(
    item =>
      item.kind === 'assistant' &&
      item.content.some(block => block.type === 'text' && block.text.includes('[[show:'))
  );
}

/** 取第一条错误说明 */
function errorText(turn: TurnGroup): string | null {
  for (const item of turn.body) {
    if (item.kind === 'error' && item.text.trim() !== '') return item.text.trim();
  }
  return null;
}

/** 推导一轮的收尾结论 */
export function turnOutcome(turn: TurnGroup): TurnOutcome {
  const meta = turn.meta;
  const elapsedMs = meta === null ? 0 : Math.max(0, meta.endedAt - meta.startedAt);
  if (meta === null || meta.status === 'open') {
    return { kind: 'open', elapsedMs, message: null, retryLabel: null, editOnly: false };
  }
  if (meta.status === 'aborted') {
    return {
      kind: 'aborted',
      elapsedMs,
      message: '已停止，内容已保留。',
      retryLabel: '重新提问',
      editOnly: false
    };
  }
  if (meta.status === 'error') {
    return {
      kind: 'error',
      elapsedMs,
      message: errorText(turn) ?? '这一轮没有完成。',
      retryLabel: '重试',
      editOnly: false
    };
  }
  const tools = turn.process.filter((item): item is ToolItemView => item.kind === 'tool');
  const partial = tools.filter(tool => tool.state === 'partial');
  if (partial.length > 0) {
    const names = [...new Set(partial.map(tool => `「${tool.title}」`))].slice(0, 2).join('、');
    return {
      kind: 'partial',
      elapsedMs,
      message: `部分结果已返回，${names}未完整返回。`,
      retryLabel: '重新查询',
      editOnly: false
    };
  }
  const settled = tools.filter(tool => tool.state === 'ok' && tool.result !== undefined);
  const last = settled[settled.length - 1];
  if (last !== undefined && zeroResult(last) && !hasShowMarker(turn)) {
    return {
      kind: 'empty',
      elapsedMs,
      message: '没有找到符合条件的结果。',
      retryLabel: '修改条件',
      editOnly: true
    };
  }
  return { kind: 'completed', elapsedMs, message: null, retryLabel: null, editOnly: false };
}

/** 收尾结论是否需要在正文下方给一行说明 */
export function needsRecovery(outcome: TurnOutcome): boolean {
  return outcome.message !== null;
}
