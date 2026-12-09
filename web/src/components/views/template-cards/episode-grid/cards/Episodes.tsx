/**
 * 章节列表
 *
 * 职责：把章节载荷映射成按类型分组的章节格。
 * 边界：只拼分组键与集号，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { Episode, ToolResultOf } from '@bgm/contract';

import { episodeTypeText } from '../../../format';
import { EpisodeGridTemplate } from '../EpisodeGridTemplate';
import type { EpisodeGridItem } from '../types';

/** 类型分组名：标签优先，缺失回退枚举 */
function groupOf(item: Episode): string | null {
  if (item.episodeTypeLabel !== null && item.episodeTypeLabel !== '') return item.episodeTypeLabel;
  return episodeTypeText(item.episodeType);
}

/** 章节列表视图 */
export function Episodes({ data }: { data: ToolResultOf<'episodes'> }): ReactNode {
  const items: EpisodeGridItem[] = data.data.map(item => ({
    id: item.id,
    name: item.name,
    nameCn: item.nameCn,
    ep: item.ep,
    sort: item.sort,
    group: groupOf(item),
    url: item.url
  }));
  return <EpisodeGridTemplate items={items} footer={{ data }} />;
}
