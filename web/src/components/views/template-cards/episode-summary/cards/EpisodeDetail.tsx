/**
 * 单集详情
 *
 * 职责：把单集载荷映射成单集摘要参数。
 * 边界：只拼集号与元信息，不渲染结构。
 */
import type { ReactNode } from 'react';

import type { Episode, ToolResultOf } from '@bgm/contract';

import { countText, dateText } from '../../../format';
import { EpisodeSummaryTemplate } from '../EpisodeSummaryTemplate';

/** 时长文本：优先秒数换算，其次原始时长 */
function durationText(item: Episode): string | null {
  if (item.durationSeconds !== null && item.durationSeconds > 0) {
    return `${Math.max(1, Math.round(item.durationSeconds / 60))} 分钟`;
  }
  return item.duration !== null && item.duration !== '' ? item.duration : null;
}

/** 集号文本：优先集号，其次排序键与类型 */
function numberText(item: Episode): string | null {
  if (item.ep !== null) return `第 ${item.ep} 话`;
  if (item.sort !== null) return `第 ${item.sort} 话`;
  return item.episodeTypeLabel;
}

/** 截断提示 */
function summaryNote(item: Episode): string | null {
  if (item.descriptionTruncated !== true) return null;
  return `已截断（原文 ${countText(item.descriptionTotalChars) ?? '未知'} 字）`;
}

/** 单集详情视图 */
export function EpisodeDetail({ data }: { data: ToolResultOf<'episode_details'> }): ReactNode {
  const item = data.data;
  const description = item.description ?? '';
  const comments =
    item.commentCount === null ? null : `${countText(item.commentCount) ?? '0'} 条评论`;
  return (
    <EpisodeSummaryTemplate
      number={numberText(item)}
      name={item.name}
      nameCn={item.nameCn}
      url={item.url}
      meta={[item.episodeTypeLabel, dateText(item.airDate), durationText(item), comments]}
      summary={description === '' ? null : { text: description, note: summaryNote(item) }}
      footer={{ data }}
    />
  );
}
