/**
 * 公开收藏
 *
 * 职责：把公开收藏载荷映射成收藏行参数。
 * 边界：只拼标题与状态，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { SubjectSummary, ToolResultOf, UserCollection } from '@bgm/contract';

import { relTimeText, statusShort } from '../../../format';
import { CollectionRowsTemplate } from '../CollectionRowsTemplate';
import type { CollectionRowItem } from '../types';

/** 判断是否为完整条目摘要 */
function isSubjectSummary(value: UserCollection['subject']): value is SubjectSummary {
  return 'name' in value;
}

/** 公开收藏视图 */
export function UserCollections({ data }: { data: ToolResultOf<'user_collections'> }): ReactNode {
  const items: CollectionRowItem[] = data.data.map(entry => {
    const subject = entry.subject;
    const full = isSubjectSummary(subject);
    const type = full ? subject.type : null;
    return {
      id: entry.subjectId,
      name: full ? subject.name : '未知条目',
      nameCn: full ? subject.nameCn : null,
      image: full ? subject.image : undefined,
      url: subject.url,
      rating: entry.personalRating,
      status: statusShort(entry.collectionStatus, type),
      time: relTimeText(entry.updatedAt),
      comment: entry.comment
    };
  });
  return <CollectionRowsTemplate items={items} footer={{ data }} />;
}
