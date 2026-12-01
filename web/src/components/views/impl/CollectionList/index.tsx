/**
 * 公开收藏视图
 *
 * 职责：一行一部渲染封面、个人评分、进度与两行短评。
 * 边界：只读收藏载荷，空结果交给容器。
 */
import type { ReactNode } from 'react';
import type { SubjectSummary, ToolResultOf, UserCollection } from '@bgm/contract';
import { relTimeText, scoreText, statusShort } from '../../format';
import { Chips } from '../../parts/Chips';
import { MetaRow } from '../../parts/Meta';
import { Poster } from '../../parts/Poster';
import { SiteLink } from '../../parts/SiteLink';

/** 短评上方标签的显示上限 */
const TAG_LIMIT = 2;

/** 判断是否为完整条目摘要 */
function isSubjectSummary(value: UserCollection['subject']): value is SubjectSummary {
  return 'name' in value;
}

/** 进度文本，总集数未知时只写已看数 */
function progressText(item: UserCollection, total: number | null): string | null {
  if (item.epStatus === null) return null;
  return total !== null && total > 0 ? `看到 ${item.epStatus}/${total}` : `看到 ${item.epStatus}`;
}

/** 一行收藏 */
function CollectionRow({ item }: { item: UserCollection }): ReactNode {
  const subject = item.subject;
  const full = isSubjectSummary(subject);
  const name = full ? subject.name : '未知条目';
  const cn = full && subject.nameCn !== null && subject.nameCn !== '' && subject.nameCn !== subject.name
    ? subject.nameCn
    : null;
  const type = full ? subject.type : null;
  const total = full ? subject.totalEpisodes : null;
  const status = statusShort(item.collectionStatus, type);
  const progress = progressText(item, total);
  const rating = scoreText(item.personalRating);
  const time = relTimeText(item.updatedAt);
  return (
    <li className="vCollectRow">
      <a className="vCollectRowLink" href={subject.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={full ? subject.image : undefined} name={name} shape="thumb" />
      </a>
      <span className="vCollectBody">
        <span className="vCollectTop">
          <a className="vLineLink" href={subject.url ?? undefined} target="_blank" rel="noreferrer">
            <span className="vTitleMain">{name}</span>
            {cn === null ? null : <span className="vTitleCn">{cn}</span>}
          </a>
          <Chips items={item.personalTags} limit={TAG_LIMIT} />
          {rating === null ? null : <span className="vPersonal" data-strong="1">{rating}</span>}
          {status === null ? null : <span className="vRel">{status}</span>}
        </span>
        <span className="vLineMeta"><MetaRow parts={[progress, time]} /></span>
        {item.comment === undefined || item.comment === ''
          ? null
          : <span className="vCollectCommentIn">{item.comment}</span>}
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
        {data.data.map((item, index) => <CollectionRow key={`${item.subjectId ?? 'x'}-${index}`} item={item} />)}
      </ul>
      <SiteLink data={data} />
    </>
  );
}
