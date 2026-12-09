/**
 * 作品评论
 *
 * 职责：把评论载荷映射成评论卡参数。
 * 边界：只拼显示名与截断提示，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { SubjectComment, ToolResultOf } from '@bgm/contract';
import { COMMENT_SHOW_LIMIT } from '@bgm/contract';

import { relTimeText, statusShort } from '../../../format';
import { CommentCardsTemplate } from '../CommentCardsTemplate';
import type { CommentCardItem } from '../types';

/** 显示名：昵称优先，空则用户名 */
function displayName(item: SubjectComment): string {
  const nickname = item.author.nickname;
  if (nickname !== null && nickname !== '') return nickname;
  const username = item.author.username;
  return username !== null && username !== '' ? username : '匿名';
}

/** 截断提示 */
function cutNote(item: SubjectComment): string | null {
  return item.commentTruncated === true ? `原文 ${item.commentTotalChars ?? '?'} 字` : null;
}

/** 作品评论视图 */
export function SubjectComments({ data }: { data: ToolResultOf<'subject_comments'> }): ReactNode {
  const items: CommentCardItem[] = data.data.slice(0, COMMENT_SHOW_LIMIT).map(item => ({
    id: item.id,
    name: displayName(item),
    avatar: item.author.avatar,
    home: item.author.url,
    time: relTimeText(item.updatedAt),
    status: statusShort(item.collectionStatus, 2),
    rating: item.rating,
    text: item.comment !== null && item.comment !== '' ? item.comment : '（无正文）',
    cutNote: cutNote(item)
  }));
  return <CommentCardsTemplate items={items} footer={{ data }} />;
}
