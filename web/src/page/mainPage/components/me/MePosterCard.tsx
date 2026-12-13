/**
 * 海报墙单张海报
 *
 * 职责：渲染封面、标题与一行状态操作，并派发打开与订阅。
 * 边界：只读 props，不取 store 也不发请求。
 */
import type { ReactNode } from 'react';

import { Poster } from '../../../../components/views/parts/Poster';
import { formatPercent, recordStatusLabel } from '../../utils/downloadStatus';
import {
  episodeLabel,
  latestEpisodeOf,
  titleOf,
  toneOf,
  yearLabel,
  type MeTile
} from '../../utils/meLibrary';
import { MeIcon, type MeIconName } from './MeIcons';

/** 状态图标 */
const STATUS_ICON: Record<string, MeIconName> = {
  submitted: 'clock',
  downloading: 'download',
  paused: 'pause',
  completed: 'check',
  failed: 'alert'
};

/** 状态后缀 */
function stateSuffix(tile: MeTile): string {
  const record = tile.record;
  if (record === null) return '';
  if (record.status === 'downloading') return '';
  if (record.status === 'submitted') return ' · 等待';
  if (record.status === 'paused') return ' · 暂停';
  if (record.status === 'completed') return ' · 完成';
  return record.failureStage === 'task' ? ' · 出错' : ' · 失败';
}

/** 单张海报 */
export function MePosterCard({
  tile,
  onOpen,
  onSubscribe,
  onShowDownloads
}: {
  tile: MeTile;
  onOpen(): void;
  onSubscribe(): void;
  onShowDownloads(): void;
}): ReactNode {
  const title = titleOf(tile);
  const record = tile.record;
  const subscription = tile.subscription;
  const auto = subscription?.download?.enabled === true;
  const latest = tile.latestEpisode ?? latestEpisodeOf(subscription);
  const idle =
    subscription === null
      ? yearLabel(tile.year)
      : latest === null
        ? '暂无新集'
        : `更新至第 ${latest} 集`;
  const subLabel = subscription === null ? '订阅' : auto ? '自动' : '已订阅';
  return (
    <article className="meTile">
      <button
        type="button"
        className="mePoster"
        aria-label={`查看《${title}》的资源`}
        onClick={onOpen}
      >
        <Poster src={tile.image} name={title} />
        <span className="mePosterVeil" aria-hidden="true">
          查看资源
          <MeIcon name="right" size={14} />
        </span>
      </button>
      <button type="button" className="meName" title={title} onClick={onOpen}>
        {title}
      </button>
      <div className="meMeta">
        {record === null ? (
          <span className="meState" data-tone={subscription === null ? 'idle' : 'sub'}>
            {idle}
          </span>
        ) : (
          <button
            type="button"
            className="meState"
            data-tone={toneOf(record.status)}
            title={`${recordStatusLabel(record)}${record.error === null ? '' : `：${record.error}`}`}
            onClick={onShowDownloads}
          >
            <MeIcon name={STATUS_ICON[record.status] ?? 'clock'} size={13} />
            <span className="meStateText">
              {episodeLabel(record.episodeNumber, record.episode)}
              {stateSuffix(tile)}
            </span>
            {record.status === 'downloading' ? (
              <span className="meStateNum">{formatPercent(record.progress)}</span>
            ) : null}
          </button>
        )}
        <button
          type="button"
          className="meSub"
          data-auto={auto}
          data-on={subscription !== null}
          title={subscription === null ? `${title} · 添加订阅` : `${title} · 订阅设置`}
          onClick={onSubscribe}
        >
          {subscription === null ? <MeIcon name="plus" size={13} /> : null}
          {subLabel}
        </button>
      </div>
    </article>
  );
}
