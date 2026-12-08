/**
 * 公开收藏视图
 *
 * 职责：一行一部渲染封面、五星评分、状态与两行短评。
 * 边界：只读收藏载荷，空结果交给容器。
 */
import type { ReactNode } from 'react';

import type { SubjectSummary, ToolResultOf, UserCollection } from '@bgm/contract';

import { relTimeText, statusShort } from '../../format';
import { Stars } from '../../parts/Badges';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 判断是否为完整条目摘要 */
function isSubjectSummary(value: UserCollection['subject']): value is SubjectSummary {
  return 'name' in value;
}

/** 一行收藏 */
function CollectionRow({ item }: { item: UserCollection }): ReactNode {
  const subject = item.subject;
  const full = isSubjectSummary(subject);
  const name = full ? subject.name : '未知条目';
  const cn =
    full && subject.nameCn !== null && subject.nameCn !== '' && subject.nameCn !== subject.name
      ? subject.nameCn
      : null;
  const type = full ? subject.type : null;
  const status = statusShort(item.collectionStatus, type);
  const time = relTimeText(item.updatedAt);
  const url = subject.url ?? undefined;
  return (
    <li className="vCollectRow">
      <a className="vCollectRowLink" href={url} target="_blank" rel="noreferrer">
        <Poster src={full ? subject.image : undefined} name={name} shape="thumb" />
      </a>
      <span className="vCollectBody">
        <span className="vCollectTop">
          <a className="vLineLink" href={url} target="_blank" rel="noreferrer">
            <span className="vTitleMain">{name}</span>
            {cn === null ? null : <span className="vTitleCn">{cn}</span>}
          </a>
        </span>
        <span className="vCollectMeta">
          <Stars value={item.personalRating} />
          {status === null ? null : <span className="vRel">{status}</span>}
          <span className="vLineMeta">{time}</span>
        </span>
        {item.comment === undefined || item.comment === '' ? null : (
          <span className="vCollectCommentIn">{item.comment}</span>
        )}
      </span>
    </li>
  );
}

/** 公开收藏视图 */
export function CollectionList({ data }: { data: ToolResultOf<'user_collections'> }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      <ul className="vCollectList">
        {data.data.map((item, index) => (
          <CollectionRow key={`${item.subjectId ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
      <SiteLink data={data} />
    </>
  );
}
