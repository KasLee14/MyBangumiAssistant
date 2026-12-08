/**
 * 单集详情视图
 *
 * 职责：一行交代集号标题时长评论数，简介作正文。
 * 边界：只读单集载荷，缺字段整项省略。
 */
import type { ReactNode } from 'react';

import type { Episode, ToolResultOf } from '@bgm/contract';

import { countText, dateText } from '../../format';
import { MetaRow, Section } from '../../parts/Meta';
import { SiteLink } from '../../parts/SiteLink';

/** 时长文本：优先秒数换算，其次原始时长 */
function durationText(item: Episode): string | null {
  if (item.durationSeconds !== null && item.durationSeconds > 0) {
    return `${Math.max(1, Math.round(item.durationSeconds / 60))} 分钟`;
  }
  return item.duration !== null && item.duration !== '' ? item.duration : null;
}

/** 集号文本：优先集号，其次排序键与类型 */
function episodeNo(item: Episode): string | null {
  if (item.ep !== null) return `第 ${item.ep} 话`;
  if (item.sort !== null) return `第 ${item.sort} 话`;
  return item.episodeTypeLabel;
}

/** 单集详情视图 */
export function EpisodeDetail({ data }: { data: ToolResultOf<'episode_details'> }): ReactNode {
  const item = data.data;
  const no = episodeNo(item);
  const description = item.description ?? '';
  const comments =
    item.commentCount === null ? null : `${countText(item.commentCount) ?? '0'} 条评论`;
  return (
    <>
      <div className="vEpLine">
        {no === null ? null : <span className="vEpNo">{no}</span>}
        <span className="vEpBody">
          <span className="vEpName">
            <a
              className="vEpNameLink"
              href={item.url ?? undefined}
              target="_blank"
              rel="noreferrer"
            >
              {item.name}
            </a>
            {item.nameCn === null || item.nameCn === '' || item.nameCn === item.name ? null : (
              <span className="vEpCn">{item.nameCn}</span>
            )}
          </span>
          <span className="vLineMeta">
            <MetaRow
              parts={[item.episodeTypeLabel, dateText(item.airDate), durationText(item), comments]}
            />
          </span>
        </span>
      </div>
      {description === '' ? null : (
        <Section
          title="简介"
          note={
            item.descriptionTruncated === true
              ? `已截断（原文 ${countText(item.descriptionTotalChars) ?? '未知'} 字）`
              : null
          }
        >
          <p className="vProse">{description}</p>
        </Section>
      )}
      <SiteLink data={data} />
    </>
  );
}
