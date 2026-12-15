/**
 * 收藏行模板
 *
 * 职责：一行一部渲染封面、评分状态与短评。
 * 边界：只消费收藏条目，不判空、不切片。
 */
import type { ReactNode } from 'react';

import { Poster } from '../../../poster';
import { Stars } from '../../parts/Badges';
import { SiteFooter } from '../../parts/SiteLink';
import type { CollectionRowItem, CollectionRowsTemplateProps } from './types';

/** 中文名与原名不同才显示 */
function cnOf(item: CollectionRowItem): string | null {
  const cn = item.nameCn;
  return cn !== null && cn !== undefined && cn !== '' && cn !== item.name ? cn : null;
}

/** 一行收藏 */
function CollectionRow({ item }: { item: CollectionRowItem }): ReactNode {
  const cn = cnOf(item);
  const comment = item.comment;
  return (
    <li className="vCollRow">
      <a className="vCollRowLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <Poster src={item.image} name={item.name} shape="thumb" />
      </a>
      <span className="vCollBody">
        <span className="vCollTop">
          <a
            className="vCollLineLink"
            href={item.url ?? undefined}
            target="_blank"
            rel="noreferrer"
          >
            <span className="vCollTitleMain">{item.name}</span>
            {cn === null ? null : <span className="vCollTitleCn">{cn}</span>}
          </a>
        </span>
        <span className="vCollMeta">
          <Stars value={item.rating} />
          {item.status === null ? null : <span className="vRel">{item.status}</span>}
          <span className="vLineMeta">{item.time}</span>
        </span>
        {comment === undefined || comment === null || comment === '' ? null : (
          <span className="vCollCommentIn">
            <span>{comment}</span>
          </span>
        )}
      </span>
    </li>
  );
}

/** 收藏行模板 */
export function CollectionRowsTemplate({ items, footer }: CollectionRowsTemplateProps): ReactNode {
  if (items.length === 0) return null;
  return (
    <>
      <ul className="vCollList">
        {items.map((item, index) => (
          <CollectionRow key={`${item.id ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
      <SiteFooter footer={footer} />
    </>
  );
}
