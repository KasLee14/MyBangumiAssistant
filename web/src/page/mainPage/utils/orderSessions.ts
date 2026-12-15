/**
 * 会话排序
 *
 * 职责：按修改时间给会话列表一条稳定顺序。
 * 边界：不改会话数据，不决定分组与显隐。
 */
import type { SessionOptionView } from '../../../types/protocol';

/** 修改时间的毫秒值 */
const stamp = (modified: string): number => {
  const at = Date.parse(modified);
  return Number.isFinite(at) ? at : 0;
};

/** 按修改时间倒序排列会话 */
export function orderSessions(sessions: readonly SessionOptionView[]): SessionOptionView[] {
  return [...sessions].sort((left, right) => {
    const diff = stamp(right.modified) - stamp(left.modified);
    if (diff !== 0) return diff;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
}
