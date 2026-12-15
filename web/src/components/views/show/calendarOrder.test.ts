/**
 * 展示顺序回归
 *
 * 职责：检查放送补查、季度切换与作品顺序。
 * 边界：只用本地载荷验证入池与展示标记。
 */
import { expect, it } from 'vitest';

import type { TranscriptItemView } from '@bgm/contract';

import { buildPool } from '../pool';
import { splitShowLine } from './parse';
import { resolveShow } from './resolve';

/** 构造展示池读取的工具载荷 */
function tool(data: Record<string, unknown>): TranscriptItemView {
  return { kind: 'tool', result: { data } } as unknown as TranscriptItemView;
}

/** 按实际正文标记取数 */
function show(text: string, pool: ReturnType<typeof buildPool>) {
  const piece = splitShowLine(text)?.[0];
  if (piece?.kind !== 'show') throw new Error(text);
  return resolveShow(piece.block, pool);
}

it('同季度整周和周末补查合并，较短截断页不会覆盖完整日期', () => {
  const day = (id: number, count = 1) => ({
    weekday: { id },
    total: 2,
    truncated: count < 2,
    subjects: Array.from({ length: count }, (_, i) => ({ id: id * 10 + i, name: '动画' }))
  });
  const calendar = (days: ReturnType<typeof day>[], season = '秋') =>
    tool({ kind: 'calendar', season, days });
  const items = [
    calendar(Array.from({ length: 7 }, (_, i) => day(i + 1))),
    calendar([day(6, 2)]),
    calendar([day(7, 2)]),
    calendar([day(7)])
  ];
  const pool = buildPool(items);
  expect(pool.calendar?.days.map(d => d.subjects.length)).toEqual([1, 1, 1, 1, 1, 2, 2]);
  for (let i = 1; i <= 7; i++) {
    expect(show('[[show:airing|weekday=' + i + ']]', pool)).toMatchObject({
      payload: { focus: { weekday: i } }
    });
  }
  expect(buildPool([...items, calendar([day(2)], '冬')]).calendar?.days).toHaveLength(1);
});

it('作品默认沿用正文顺序，评分榜显式排序', () => {
  const pool = buildPool([
    tool({
      kind: 'subject_search',
      data: [
        { id: 1, name: '后篇', score: 9 },
        { id: 2, name: '前篇', score: 6 }
      ]
    })
  ]);
  expect(show('[[show:ranked|subjects=2,1]]', pool)).toMatchObject({
    payload: { data: [{ id: 2 }, { id: 1 }] }
  });
  expect(show('[[show:ranked|subjects=2,1&basis=score]]', pool)).toMatchObject({
    payload: { data: [{ id: 1 }, { id: 2 }] }
  });
});
