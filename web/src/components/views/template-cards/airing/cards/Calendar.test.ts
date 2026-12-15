/**
 * 每日放送投影断言
 *
 * 职责：断言日历载荷的模式选择、星期排序、标题回退与条目投影。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { CalendarDay, SubjectSummary, ToolResultOf } from '@bgm/contract';

import type { AiringTemplateProps } from '../types';
import { Calendar } from './Calendar';

/** 构造作品摘要 */
function subjectOf(id: number, overrides: Partial<SubjectSummary> = {}): SubjectSummary {
  return {
    id,
    type: 2,
    typeLabel: '动画',
    name: `作品 ${id}`,
    nameCn: `中文 ${id}`,
    date: '2026-10-01',
    platform: null,
    score: 7.5,
    rank: null,
    ratingCount: 100,
    totalEpisodes: null,
    totalVolumes: null,
    image: `https://lain.bgm.tv/pic/cover/l/${id}.jpg`,
    url: `https://bgm.tv/subject/${id}`,
    ...overrides
  };
}

/** 构造一个放送日 */
function dayOf(id: number | null, cn: string | null, subjects: SubjectSummary[]): CalendarDay {
  return {
    weekday: { id, cn, ja: null, en: null },
    total: subjects.length,
    returnedCount: subjects.length,
    truncated: false,
    subjects
  };
}

/** 拼一份日历载荷 */
function payloadOf(
  days: readonly CalendarDay[],
  overrides: Partial<ToolResultOf<'calendar'>> = {}
): ToolResultOf<'calendar'> {
  return {
    kind: 'calendar',
    asOf: '2026-12-14T00:00:00.000Z',
    season: '2026 年秋季',
    airDateRange: null,
    days: [...days],
    ...overrides
  };
}

/** 取模板参数 */
function propsOf(payload: ToolResultOf<'calendar'>): AiringTemplateProps {
  return (Calendar({ data: payload }) as ReactElement<AiringTemplateProps>).props;
}

describe('每日放送 → 放送表参数', () => {
  it('周历模式：按 weekday.id 升序排列，缺失排最后，原样投影六个条目字段', () => {
    const withoutImage = subjectOf(9, { id: null, nameCn: null, score: 0, url: null });
    delete withoutImage.image;
    const payload = payloadOf([
      dayOf(5, '星期五', [subjectOf(5)]),
      dayOf(null, null, [withoutImage]),
      dayOf(1, '星期一', [subjectOf(1)])
    ]);
    const props = propsOf(payload);
    expect(props.mode).toBe('week');
    expect(props.title).toBe('2026 年秋季');
    expect(props.days).toStrictEqual([
      {
        weekday: '星期一',
        items: [
          {
            id: 1,
            name: '作品 1',
            nameCn: '中文 1',
            image: 'https://lain.bgm.tv/pic/cover/l/1.jpg',
            url: 'https://bgm.tv/subject/1',
            score: 7.5
          }
        ]
      },
      {
        weekday: '星期五',
        items: [
          {
            id: 5,
            name: '作品 5',
            nameCn: '中文 5',
            image: 'https://lain.bgm.tv/pic/cover/l/5.jpg',
            url: 'https://bgm.tv/subject/5',
            score: 7.5
          }
        ]
      },
      {
        weekday: null,
        items: [
          {
            id: null,
            name: '作品 9',
            nameCn: null,
            image: undefined,
            url: null,
            score: 0
          }
        ]
      }
    ]);
    expect(props.footer?.data).toBe(payload);
  });

  it('单日聚焦命中时切到 single 模式；未命中或无焦点回落 week 模式', () => {
    const days = [dayOf(3, '星期三', [subjectOf(3)]), dayOf(1, '星期一', [subjectOf(1)])];
    const singlePayload = payloadOf(days, { focus: { weekday: 3 } });
    const single = propsOf(singlePayload);
    expect(single.mode).toBe('single');
    expect(single.footer?.data).toBe(singlePayload);
    expect(single.days).toStrictEqual([
      {
        weekday: '星期三',
        items: [
          {
            id: 3,
            name: '作品 3',
            nameCn: '中文 3',
            image: 'https://lain.bgm.tv/pic/cover/l/3.jpg',
            url: 'https://bgm.tv/subject/3',
            score: 7.5
          }
        ]
      }
    ]);

    const missed = propsOf(payloadOf(days, { focus: { weekday: 7 } }));
    expect(missed.mode).toBe('week');
    expect(missed.days.map(item => item.weekday)).toStrictEqual(['星期一', '星期三']);
  });

  it('季度为空串时标题回退「每日放送」，空数组原样透传', () => {
    const payload = payloadOf([], { season: '' });
    const props = propsOf(payload);
    expect(props.title).toBe('每日放送');
    expect(props.mode).toBe('week');
    expect(props.days).toStrictEqual([]);
    expect(props.footer?.data).toBe(payload);
  });
});
