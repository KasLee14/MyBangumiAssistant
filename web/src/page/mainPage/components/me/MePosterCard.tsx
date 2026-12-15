/**
 * 海报墙单张海报
 *
 * 职责：渲染封面、标题与一行状态操作，并派发打开与订阅。
 * 边界：只读 props，不取 store 也不发请求。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { MeIcon, type MeIconName } from '../../../../components/icons/MeIcons';
import { Poster } from '../../../../components/poster';
import { formatPercent, recordStatusLabel } from '../../../../utils/downloadStatus';
import {
  episodeLabel,
  latestEpisodeOf,
  titleOf,
  toneOf,
  yearLabel,
  type MeTile
} from '../../../../utils/meLibrary';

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

/** 登记即将进入滚动视口的海报 */
const waiting = new WeakMap<Element, () => void>();
/** 共享海报墙的预取观察器 */
let observer: IntersectionObserver | undefined;

/** 单张海报 */
export function MePosterCard({
  tile,
  eager,
  onOpen,
  onSubscribe,
  onShowDownloads
}: {
  tile: MeTile;
  eager: boolean;
  onOpen(): void;
  onSubscribe(): void;
  onShowDownloads(): void;
}): ReactNode {
  const card = useRef<HTMLElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const node = card.current;
    if (!node || eager || nearby) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNearby(true);
      return;
    }
    const options = { rootMargin: '360px 0px', scrollMargin: '360px 0px' };
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) waiting.get(entry.target)?.();
      }
    }, options);
    waiting.set(node, () => setNearby(true));
    observer.observe(node);
    return () => {
      observer?.unobserve(node);
      waiting.delete(node);
    };
  }, [eager, nearby]);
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
    <article ref={card} className="meTile">
      <button
        type="button"
        className="mePoster"
        aria-label={`查看《${title}》的资源`}
        onClick={onOpen}
      >
        {eager || nearby ? <Poster src={tile.image} name={title} eager={eager} /> : null}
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
