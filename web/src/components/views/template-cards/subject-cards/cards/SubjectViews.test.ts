/**
 * 作品视图入口断言
 *
 * 职责：断言四个作品视图把载荷交给模板的参数一致。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { SubjectSummary, ToolResultKind, ToolResultOf } from '@bgm/contract';

import type { SubjectCardsTemplateProps } from '../types';
import { PersonSubjects } from './PersonSubjects';
import { SubjectBrowse } from './SubjectBrowse';
import { SubjectRelations } from './SubjectRelations';
import { SubjectSearch } from './SubjectSearch';

/** 一条齐全的作品摘要，按需覆盖字段 */
function summaryOf(id: number, overrides: Partial<SubjectSummary> = {}): SubjectSummary {
  return {
    id,
    type: 2,
    typeLabel: '动画',
    name: `作品 ${id}`,
    nameCn: `中文 ${id}`,
    date: '2009-04-02',
    platform: 'TV',
    score: 5 + id,
    rank: id * 100,
    ratingCount: 31570,
    totalEpisodes: 14,
    totalVolumes: 0,
    image: `https://lain.bgm.tv/pic/cover/l/${id}.jpg`,
    url: `https://bgm.tv/subject/${id}`,
    ...overrides
  };
}

/** 五条字段各异的作品 */
const DATA = [1, 2, 3, 4, 5].map(id => summaryOf(id));

/** 分页元信息 */
function pageOf(count: number) {
  return {
    total: count,
    limit: 8,
    offset: 0,
    returnedCount: count,
    nextOffset: null,
    hasMore: false,
    complete: true
  };
}

/** 调一次视图，取模板参数 */
function propsOf<K extends ToolResultKind>(
  view: (props: { data: ToolResultOf<K> }) => unknown,
  data: ToolResultOf<K>
): SubjectCardsTemplateProps {
  return (view({ data }) as ReactElement<SubjectCardsTemplateProps>).props;
}

/** 期待的作品卡片条目 */
function itemsOf(count: number) {
  return [1, 2, 3, 4, 5].slice(0, count).map(id => ({
    id,
    name: `作品 ${id}`,
    nameCn: `中文 ${id}`,
    image: `https://lain.bgm.tv/pic/cover/l/${id}.jpg`,
    url: `https://bgm.tv/subject/${id}`,
    score: 5 + id,
    rank: id * 100
  }));
}

describe('作品视图入口', () => {
  it.each([
    {
      name: '作品搜索',
      make: (data: readonly SubjectSummary[]) => {
        const payload: ToolResultOf<'subject_search'> = {
          kind: 'subject_search',
          visibility: 'public_sfw',
          data: [...data],
          page: pageOf(data.length)
        };
        return { payload, props: propsOf(SubjectSearch, payload) };
      }
    },
    {
      name: '分类浏览',
      make: (data: readonly SubjectSummary[]) => {
        const payload: ToolResultOf<'subject_browse'> = {
          kind: 'subject_browse',
          visibility: 'public_sfw',
          data: [...data],
          page: pageOf(data.length)
        };
        return { payload, props: propsOf(SubjectBrowse, payload) };
      }
    },
    {
      name: '关联作品',
      make: (data: readonly SubjectSummary[]) => {
        const payload: ToolResultOf<'subject_relations'> = {
          kind: 'subject_relations',
          subjectId: 1,
          data: [...data],
          page: pageOf(data.length)
        };
        return { payload, props: propsOf(SubjectRelations, payload) };
      }
    },
    {
      name: '参与作品',
      make: (data: readonly SubjectSummary[]) => {
        const payload: ToolResultOf<'person_subjects'> = {
          kind: 'person_subjects',
          personId: 1,
          data: [...data],
          page: pageOf(data.length)
        };
        return { payload, props: propsOf(PersonSubjects, payload) };
      }
    }
  ])('$name：两条卡片、五条清单行且页脚引用原载荷', ({ make }) => {
    const two = make(DATA.slice(0, 2));
    expect(two.props.items).toStrictEqual(itemsOf(2));
    expect(two.props.layout).toBe('cards');
    expect(two.props.footer?.data).toBe(two.payload);

    const five = make(DATA);
    expect(five.props.items).toStrictEqual(itemsOf(5));
    expect(five.props.layout).toBe('rows');
    expect(five.props.footer?.data).toBe(five.payload);
  });
});
