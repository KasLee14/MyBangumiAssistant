/**
 * 作品搜索投影断言
 *
 * 职责：断言载荷到作品卡片参数的投影、排布选择与透传。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { SubjectSummary, ToolResultOf } from '@bgm/contract';

import type { SubjectCardsTemplateProps } from '../types';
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
    score: 8.3,
    rank: 101,
    ratingCount: 31570,
    totalEpisodes: 14,
    totalVolumes: 0,
    url: `https://bgm.tv/subject/${id}`,
    ...overrides
  };
}

/** 拼一份作品搜索载荷 */
function payloadOf(data: readonly SubjectSummary[]): ToolResultOf<'subject_search'> {
  return {
    kind: 'subject_search',
    visibility: 'public_sfw',
    data: [...data],
    page: {
      total: data.length,
      limit: 8,
      offset: 0,
      returnedCount: data.length,
      nextOffset: null,
      hasMore: false,
      complete: true
    }
  };
}

/** 调一次业务组件，取它交给模板的参数 */
function propsOf(data: readonly SubjectSummary[]): SubjectCardsTemplateProps {
  const view = SubjectSearch({
    data: payloadOf(data)
  }) as ReactElement<SubjectCardsTemplateProps>;
  return view.props;
}

describe('作品搜索 → 作品卡片参数', () => {
  it('三条结果：卡片墙，只留七个展示字段', () => {
    const props = propsOf([summaryOf(1), summaryOf(2), summaryOf(3)]);
    expect(props.layout).toBe('cards');
    expect(props.items).toStrictEqual([
      {
        id: 1,
        name: '作品 1',
        nameCn: '中文 1',
        image: undefined,
        url: 'https://bgm.tv/subject/1',
        score: 8.3,
        rank: 101
      },
      {
        id: 2,
        name: '作品 2',
        nameCn: '中文 2',
        image: undefined,
        url: 'https://bgm.tv/subject/2',
        score: 8.3,
        rank: 101
      },
      {
        id: 3,
        name: '作品 3',
        nameCn: '中文 3',
        image: undefined,
        url: 'https://bgm.tv/subject/3',
        score: 8.3,
        rank: 101
      }
    ]);
  });

  it('四条结果仍是卡片墙', () => {
    const props = propsOf([summaryOf(1), summaryOf(2), summaryOf(3), summaryOf(4)]);
    expect(props.layout).toBe('cards');
    expect(props.items).toHaveLength(4);
  });

  it('五条结果改清单行', () => {
    const props = propsOf([1, 2, 3, 4, 5].map(id => summaryOf(id)));
    expect(props.layout).toBe('rows');
    expect(props.items).toHaveLength(5);
  });

  it('零条结果不判空，排布照给', () => {
    const props = propsOf([]);
    expect(props.layout).toBe('cards');
    expect(props.items).toStrictEqual([]);
  });

  it('可选字段缺失：原样透传，不当空串也不兜底', () => {
    const props = propsOf([
      summaryOf(9, { nameCn: null, score: null, rank: null, url: null, image: '' })
    ]);
    expect(props.items).toStrictEqual([
      {
        id: 9,
        name: '作品 9',
        nameCn: null,
        image: '',
        url: null,
        score: null,
        rank: null
      }
    ]);
  });

  it('中文名为空串：原样透传', () => {
    const props = propsOf([summaryOf(9, { nameCn: '' })]);
    expect(props.items).toStrictEqual([
      {
        id: 9,
        name: '作品 9',
        nameCn: '',
        image: undefined,
        url: 'https://bgm.tv/subject/9',
        score: 8.3,
        rank: 101
      }
    ]);
  });

  it('有封面的摘要：image 原样透传', () => {
    const props = propsOf([summaryOf(9, { image: 'https://lain.bgm.tv/pic/cover/l/9.jpg' })]);
    expect(props.items).toStrictEqual([
      {
        id: 9,
        name: '作品 9',
        nameCn: '中文 9',
        image: 'https://lain.bgm.tv/pic/cover/l/9.jpg',
        url: 'https://bgm.tv/subject/9',
        score: 8.3,
        rank: 101
      }
    ]);
  });

  it('0 分与 0 名次原样透传，不折成 null', () => {
    const props = propsOf([summaryOf(9, { score: 0, rank: 0 })]);
    expect(props.items).toStrictEqual([
      {
        id: 9,
        name: '作品 9',
        nameCn: '中文 9',
        image: undefined,
        url: 'https://bgm.tv/subject/9',
        score: 0,
        rank: 0
      }
    ]);
  });

  it('载荷原样交给页脚，不复制不改写', () => {
    const payload = payloadOf([summaryOf(1)]);
    const view = SubjectSearch({ data: payload }) as ReactElement<SubjectCardsTemplateProps>;
    expect(view.props.footer?.data).toBe(payload);
  });
});
