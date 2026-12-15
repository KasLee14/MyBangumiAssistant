/**
 * 每日放送
 *
 * 职责：把日历载荷映射成放送表参数。
 * 边界：只选模式与排日序，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { SubjectSummary, ToolResultOf } from '@bgm/contract';

import { AiringTemplate } from '../AiringTemplate';
import type { AiringDay, AiringItem } from '../types';

/** 作品摘要投影成放送条目 */
function airingItems(items: readonly SubjectSummary[]): AiringItem[] {
  return items.map(item => ({
    id: item.id,
    name: item.name,
    nameCn: item.nameCn,
    image: item.image,
    url: item.url,
    score: item.score
  }));
}

/** 每日放送视图 */
export function Calendar({ data }: { data: ToolResultOf<'calendar'> }): ReactNode {
  const title = data.season !== '' ? data.season : '每日放送';
  const focus = data.focus;
  const focused =
    focus === undefined ? undefined : data.days.find(day => day.weekday.id === focus.weekday);
  if (focused !== undefined) {
    const day: AiringDay = { weekday: focused.weekday.cn, items: airingItems(focused.subjects) };
    return <AiringTemplate days={[day]} mode="single" title={title} footer={{ data }} />;
  }
  const ordered = [...data.days].sort(
    (left, right) => (left.weekday.id ?? 99) - (right.weekday.id ?? 99)
  );
  const days: AiringDay[] = ordered.map(day => ({
    weekday: day.weekday.cn,
    items: airingItems(day.subjects)
  }));
  return <AiringTemplate days={days} mode="week" title={title} footer={{ data }} />;
}
