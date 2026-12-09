/**
 * 蜜柑资源
 *
 * 职责：把资源搜索结果映射成资源行参数。
 * 边界：只拼标签与时间，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { ToolResultOf } from '@bgm/contract';

import { dateText, releaseLanguageText, releaseResolutionText, relTimeText } from '../../../format';
import { ReleaseRowsTemplate } from '../ReleaseRowsTemplate';
import type { ReleaseRowItem } from '../types';

/** 蜜柑资源视图 */
export function Releases({ data }: { data: ToolResultOf<'releases'> }): ReactNode {
  const items: ReleaseRowItem[] = data.releases.map(item => ({
    id: item.id,
    title: item.title,
    subgroup: item.subgroup,
    size: item.size,
    language: releaseLanguageText(item.title),
    resolution: releaseResolutionText(item.title),
    time: relTimeText(item.pubDate) ?? dateText(item.pubDate),
    episodeUrl: item.episodeUrl,
    torrentUrl: item.torrentUrl
  }));
  return <ReleaseRowsTemplate items={items} footer={{ data, label: '在蜜柑计划搜索 ↗' }} />;
}
