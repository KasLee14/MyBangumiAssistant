/**
 * 条目投影成轮次
 *
 * 职责：把宿主下发的平铺条目切分成轮次。
 * 边界：不改条目内容，只做分组与归属。
 */
import type { TranscriptItemView } from '../types/protocol';
import type { TurnGroup } from '../types/turns';

/** 条目自带的轮次号 */
function turnOf(item: TranscriptItemView): number {
  if (item.kind === 'assistant' || item.kind === 'reasoning' || item.kind === 'tool')
    return item.turn;
  if (item.kind === 'turn') return item.turn;
  return 0;
}

/** 投影成轮次列表 */
export function projectTurns(items: readonly TranscriptItemView[]): TurnGroup[] {
  const turns: TurnGroup[] = [];
  let current: TurnGroup | null = null;
  for (const item of items) {
    if (item.kind === 'turn') {
      if (current !== null && current.meta === null && current.user !== null) {
        current.id = item.id;
        current.turn = item.turn;
        current.meta = item;
        continue;
      }
      current = { id: item.id, turn: item.turn, meta: item, user: null, process: [], body: [] };
      turns.push(current);
      continue;
    }
    const turn = turnOf(item);
    const startsNew =
      current === null ||
      (current.turn !== 0 && turn !== 0 && turn !== current.turn) ||
      (item.kind === 'user' && current.user !== null);
    if (startsNew) {
      current = { id: item.id, turn, meta: null, user: null, process: [], body: [] };
      turns.push(current);
    }
    if (current === null) continue;
    if (item.kind === 'user') current.user = item;
    else if (item.kind === 'reasoning' || item.kind === 'tool') current.process.push(item);
    else current.body.push(item);
  }
  return turns;
}
