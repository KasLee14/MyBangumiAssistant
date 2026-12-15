/**
 * 公开收藏投影断言
 *
 * 职责：断言公开收藏载荷到收藏行参数的投影、残片兜底与状态动词。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SubjectSummary, ToolResultOf, UserCollection } from '@bgm/contract';

import type { CollectionRowsTemplateProps } from '../types';
import { UserCollections } from './UserCollections';

/** 构造完整作品摘要 */
function subjectOf(id: number, overrides: Partial<SubjectSummary> = {}): SubjectSummary {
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
    ratingCount: 1000,
    totalEpisodes: 12,
    totalVolumes: 0,
    image: `https://lain.bgm.tv/pic/cover/l/${id}.jpg`,
    url: `https://bgm.tv/subject/${id}`,
    ...overrides
  };
}

/** 构造一条收藏记录 */
function entryOf(id: number, overrides: Partial<UserCollection> = {}): UserCollection {
  return {
    subjectId: id,
    subject: subjectOf(id),
    collectionStatus: 2,
    collectionStatusLabel: '看过',
    personalRating: 8,
    comment: `短评 ${id}`,
    epStatus: 12,
    volStatus: 0,
    updatedAt: '2026-12-11T12:00:00.000Z',
    ...overrides
  };
}

/** 拼一份公开收藏载荷 */
function payloadOf(data: readonly UserCollection[]): ToolResultOf<'user_collections'> {
  return {
    kind: 'user_collections',
    visibility: 'public',
    username: 'demo',
    data: [...data],
    page: {
      total: data.length,
      limit: 20,
      offset: 0,
      returnedCount: data.length,
      nextOffset: null,
      hasMore: false,
      complete: true
    }
  };
}

/** 取模板参数 */
function propsOf(data: readonly UserCollection[]): CollectionRowsTemplateProps {
  return (UserCollections({ data: payloadOf(data) }) as ReactElement<CollectionRowsTemplateProps>)
    .props;
}

describe('公开收藏 → 收藏行参数', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('投影九个字段，残片条目兜底未知条目，状态动词按作品类型区分', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'));

    const fragment = entryOf(4, {
      subjectId: null,
      subject: { id: null, url: null },
      collectionStatus: 2,
      personalRating: null,
      updatedAt: null
    });
    delete fragment.comment;
    const props = propsOf([
      entryOf(1, { subject: subjectOf(1, { type: 1 }), collectionStatus: 2 }),
      entryOf(2, { subject: subjectOf(2, { type: 3 }), collectionStatus: 3 }),
      entryOf(3, { subject: subjectOf(3, { type: 4 }), collectionStatus: 1 }),
      fragment
    ]);

    expect(props.items).toStrictEqual([
      {
        id: 1,
        name: '作品 1',
        nameCn: '中文 1',
        image: 'https://lain.bgm.tv/pic/cover/l/1.jpg',
        url: 'https://bgm.tv/subject/1',
        rating: 8,
        status: '读过',
        time: '3 天前',
        comment: '短评 1'
      },
      {
        id: 2,
        name: '作品 2',
        nameCn: '中文 2',
        image: 'https://lain.bgm.tv/pic/cover/l/2.jpg',
        url: 'https://bgm.tv/subject/2',
        rating: 8,
        status: '在听',
        time: '3 天前',
        comment: '短评 2'
      },
      {
        id: 3,
        name: '作品 3',
        nameCn: '中文 3',
        image: 'https://lain.bgm.tv/pic/cover/l/3.jpg',
        url: 'https://bgm.tv/subject/3',
        rating: 8,
        status: '想玩',
        time: '3 天前',
        comment: '短评 3'
      },
      {
        id: null,
        name: '未知条目',
        nameCn: null,
        image: undefined,
        url: null,
        rating: null,
        status: '看过',
        time: null,
        comment: undefined
      }
    ]);
  });

  it('0 分与空串中文名原样透传，空数组与页脚原样传递', () => {
    const zero = propsOf([
      entryOf(9, {
        subject: subjectOf(9, { nameCn: '' }),
        personalRating: 0,
        collectionStatus: 99
      })
    ]);
    expect(zero.items[0]?.nameCn).toBe('');
    expect(zero.items[0]?.rating).toBe(0);
    expect(zero.items[0]?.status).toBeNull();

    const payload = payloadOf([]);
    const emptyView = UserCollections({
      data: payload
    }) as ReactElement<CollectionRowsTemplateProps>;
    expect(emptyView.props.items).toStrictEqual([]);
    expect(emptyView.props.footer?.data).toBe(payload);
  });
});
