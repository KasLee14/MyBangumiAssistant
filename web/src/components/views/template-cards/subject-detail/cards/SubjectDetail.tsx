/**
 * 作品详情
 *
 * 职责：把作品详情载荷映射成详情面板参数。
 * 边界：只拼资料行与区块，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { InfoboxItem, SubjectDetails, ToolResultOf } from '@bgm/contract';

import { countText, dateText } from '../../../format';
import { SubjectDetailTemplate } from '../SubjectDetailTemplate';
import type { DetailSection } from '../types';

/** 侧栏资料的固定键，按此顺序展示 */
const SPEC_KEYS = ['中文名', '话数', '放送开始', '原作', '导演', '动画制作', '官方网站'] as const;

/** 按资料键取原始值 */
function infoboxOf(items: readonly InfoboxItem[], key: string): InfoboxItem['value'] | null {
  const hit = items.find(entry => entry.key === key);
  return hit === undefined ? null : hit.value;
}

/** 侧栏固定资料行 */
function specRows(item: SubjectDetails): (readonly [string, InfoboxItem['value'] | null])[] {
  const infobox = item.infobox ?? [];
  const episodes =
    item.totalEpisodes !== null && item.totalEpisodes > 0
      ? `${item.totalEpisodes} 话`
      : infoboxOf(infobox, '话数');
  const values: Record<(typeof SPEC_KEYS)[number], InfoboxItem['value'] | null> = {
    中文名: item.nameCn === null || item.nameCn === '' ? null : item.nameCn,
    话数: episodes,
    放送开始: dateText(item.date) ?? infoboxOf(infobox, '放送开始'),
    原作: infoboxOf(infobox, '原作'),
    导演: infoboxOf(infobox, '导演'),
    动画制作: infoboxOf(infobox, '动画制作'),
    官方网站: infoboxOf(infobox, '官方网站')
  };
  return SPEC_KEYS.map(key => [key, values[key]] as const);
}

/** 截断提示 */
function summaryNote(item: SubjectDetails): string | null {
  if (item.summaryTruncated !== true) return null;
  return `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）`;
}

/** 作品详情视图 */
export function SubjectDetail({ data }: { data: ToolResultOf<'subject_details'> }): ReactNode {
  const item = data.data;
  const summary = item.summary ?? '';
  const episodes =
    item.totalEpisodes !== null && item.totalEpisodes > 0 ? `${item.totalEpisodes} 话` : null;
  const sections: DetailSection[] = [
    { kind: 'summary', text: summary, note: summaryNote(item), emptyText: '暂无简介' },
    { kind: 'bars', distribution: item.ratingDistribution }
  ];
  const aside: DetailSection[] = [
    { kind: 'kv', rows: specRows(item) },
    { kind: 'collect', stats: item.collectionStats }
  ];
  return (
    <SubjectDetailTemplate
      media={{ src: item.image, name: item.name }}
      name={item.name}
      url={item.url}
      facts={{
        tag: { type: item.type, label: item.typeLabel },
        meta: [dateText(item.date), episodes]
      }}
      score={{ value: item.score, count: item.ratingCount, rank: item.rank }}
      sections={sections}
      aside={aside}
      footer={{ data }}
    />
  );
}
