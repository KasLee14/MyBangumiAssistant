/**
 * 作品选片规则
 *
 * 职责：选择作品并互换位置。
 * 边界：返回新数组，保持原有格数。
 */
import type { NineWork } from '../../../../types/protocol';

/** 每格一部作品，空位用 null */
export type Slots = (NineWork | null)[];

/** 换片时已选作品与目标格互换 */
export function chooseWork(slots: Slots, slot: number, work: NineWork | null): Slots {
  const next = slots.slice();
  const old = work ? slots.findIndex(item => item?.id === work.id) : -1;
  if (old >= 0) next[old] = slots[slot] ?? null;
  next[slot] = work;
  return next;
}
