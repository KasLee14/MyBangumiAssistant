/**
 * 章节列表视图
 *
 * 职责：按类型分组渲染「方格 + 标题」的章节格。
 * 边界：只读章节字段，不判空、不做分页。
 */
import type { ReactNode } from 'react';

import type { Episode, ToolResultOf } from '@bgm/contract';

import { episodeTypeText } from '../../format';
import { Group } from '../../parts/Meta';
import { SiteLink } from '../../parts/SiteLink';

/** 章节列表入参 */
export type EpisodeListData = ToolResultOf<'episodes'>;

/** 类型缺失时的分组名 */
const DEFAULT_TYPE = '正片';

/** 集号文本：优先集号，其次排序键 */
function episodeNo(item: Episode): string {
  if (item.ep !== null) return String(item.ep).padStart(2, '0');
  if (item.sort !== null) return String(item.sort);
  return 'SP';
}

/** 章节格 */
function EpisodeBlock({ item }: { item: Episode }): ReactNode {
  return (
    <li className="vEpBlock vEpBlockWide">
      <a className="vEpBlockLink" href={item.url ?? undefined} target="_blank" rel="noreferrer">
        <span className="vEpBlockNo">{episodeNo(item)}</span>
        <span className="vEpBlockName">
          {item.nameCn !== null && item.nameCn !== '' ? item.nameCn : item.name}
        </span>
      </a>
    </li>
  );
}

/** 按类型分组 */
function typeGroups(items: readonly Episode[]): ReactNode {
  const buckets = new Map<string, Episode[]>();
  for (const item of items) {
    const key =
      item.episodeTypeLabel !== null && item.episodeTypeLabel !== ''
        ? item.episodeTypeLabel
        : (episodeTypeText(item.episodeType) ?? DEFAULT_TYPE);
    const list = buckets.get(key);
    if (list === undefined) buckets.set(key, [item]);
    else list.push(item);
  }
  return [...buckets].map(([key, list]) => (
    <Group key={key} title={key} count={`${list.length} 集`}>
      <ul className="vEpBlocks vEpBlocksWide">
        {list.map((item, index) => (
          <EpisodeBlock key={`${item.id ?? 'x'}-${index}`} item={item} />
        ))}
      </ul>
    </Group>
  ));
}

/** 章节列表视图 */
export function EpisodeList({ data }: { data: EpisodeListData }): ReactNode {
  if (data.data.length === 0) return null;
  return (
    <>
      {typeGroups(data.data)}
      <SiteLink data={data} />
    </>
  );
}
