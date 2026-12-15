/**
 * 作品评论投影断言
 *
 * 职责：断言评论载荷切片、作者兜底、无正文与截断提示投影。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { COMMENT_SHOW_LIMIT, type SubjectComment, type ToolResultOf } from '@bgm/contract';

import type { CommentCardsTemplateProps } from '../types';
import { SubjectComments } from './SubjectComments';

/** 构造一条评论 */
function commentOf(id: number, overrides: Partial<SubjectComment> = {}): SubjectComment {
  return {
    id,
    subjectId: 1424,
    author: {
      id: 100 + id,
      username: `user_${id}`,
      nickname: `昵称 ${id}`,
      avatar: `https://lain.bgm.tv/pic/user/l/${id}.jpg`,
      url: `https://bgm.tv/user/${id}`
    },
    rating: 8,
    collectionStatus: 2,
    collectionStatusLabel: '看过',
    updatedAt: '2026-12-11T12:00:00.000Z',
    comment: `正文 ${id}`,
    url: `https://bgm.tv/subject/1424/comments#${id}`,
    ...overrides
  };
}

/** 拼一份评论列表载荷 */
function payloadOf(data: readonly SubjectComment[]): ToolResultOf<'subject_comments'> {
  return {
    kind: 'subject_comments',
    source: 'next.bgm.tv/p1',
    subjectId: 1424,
    data: [...data],
    page: {
      total: data.length,
      limit: 10,
      offset: 0,
      returnedCount: data.length,
      nextOffset: null,
      hasMore: false,
      complete: true
    }
  };
}

/** 取模板参数 */
function propsOf(data: readonly SubjectComment[]): CommentCardsTemplateProps {
  return (SubjectComments({ data: payloadOf(data) }) as ReactElement<CommentCardsTemplateProps>)
    .props;
}

describe('作品评论 → 评论卡参数', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('投影作者名回退链、空正文兜底、截断提示与固定动画状态动词', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'));

    const props = propsOf([
      commentOf(1, {
        collectionStatus: 3,
        commentTruncated: true,
        commentTotalChars: 320
      }),
      commentOf(2, {
        author: { id: null, username: 'only_user', nickname: '', avatar: null, url: null },
        rating: null,
        collectionStatus: 1,
        updatedAt: null,
        comment: '',
        commentTruncated: true
      }),
      commentOf(3, {
        id: null,
        author: { id: null, username: null, nickname: null, avatar: null, url: null },
        collectionStatus: null,
        comment: null
      })
    ]);

    expect(props.items).toStrictEqual([
      {
        id: 1,
        name: '昵称 1',
        avatar: 'https://lain.bgm.tv/pic/user/l/1.jpg',
        home: 'https://bgm.tv/user/1',
        time: '3 天前',
        status: '在看',
        rating: 8,
        text: '正文 1',
        cutNote: '原文 320 字'
      },
      {
        id: 2,
        name: 'only_user',
        avatar: null,
        home: null,
        time: null,
        status: '想看',
        rating: null,
        text: '（无正文）',
        cutNote: '原文 ? 字'
      },
      {
        id: null,
        name: '匿名',
        avatar: null,
        home: null,
        time: '3 天前',
        status: null,
        rating: 8,
        text: '（无正文）',
        cutNote: null
      }
    ]);
  });

  it('超过展示上限时只取前 COMMENT_SHOW_LIMIT 条，0 分原样透传', () => {
    const many = Array.from({ length: COMMENT_SHOW_LIMIT + 2 }, (_, idx) =>
      commentOf(idx + 1, { rating: idx === 0 ? 0 : 8 })
    );
    const props = propsOf(many);
    expect(props.items).toHaveLength(COMMENT_SHOW_LIMIT);
    expect(props.items[0]?.id).toBe(1);
    expect(props.items[0]?.rating).toBe(0);
    expect(props.items[COMMENT_SHOW_LIMIT - 1]?.id).toBe(COMMENT_SHOW_LIMIT);
  });

  it('看过状态按作品动词显示，空用户名回退匿名', () => {
    const props = propsOf([
      commentOf(4, {
        collectionStatus: 2,
        author: { id: null, username: '', nickname: '', avatar: null, url: null }
      })
    ]);
    expect(props.items[0]?.status).toBe('看过');
    expect(props.items[0]?.name).toBe('匿名');
  });

  it('空数组原样透传，载荷原样交给页脚', () => {
    const payload = payloadOf([]);
    const view = SubjectComments({ data: payload }) as ReactElement<CommentCardsTemplateProps>;
    expect(view.props.items).toStrictEqual([]);
    expect(view.props.footer?.data).toBe(payload);
  });
});
