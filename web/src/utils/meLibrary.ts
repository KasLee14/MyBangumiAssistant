/**
 * 我的 Bangumi 投影
 *
 * 职责：把收藏、订阅与记录压成海报墙与资源列表。
 * 边界：只读入参，不发请求也不改状态。
 */
import { SUBTITLE_LABELS } from '@bgm/contract';

import type {
  DownloadRecord,
  MyCollectionItem,
  SubscriptionItem,
  SubscriptionRelease
} from '../types/protocol';

/** 一张海报的数据 */
export interface MeTile {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 原名 */
  name: string;
  /** 中文名 */
  nameCn: string;
  /** 封面 */
  image: string | null;
  /** 首播年份 */
  year: number | null;
  /** 对应收藏条目；来自订阅时为 null */
  collection: MyCollectionItem | null;
  /** 对应订阅；未订阅为 null */
  subscription: SubscriptionItem | null;
  /** 最近一条值得展示的任务 */
  record: DownloadRecord | null;
  /** 订阅里最新的集数 */
  latestEpisode: number | null;
}

/** 资源筛选条件 */
export interface MeReleaseFilter {
  /** 字幕组名；空串表示不限 */
  group: string;
  /** 分辨率；空串表示不限 */
  resolution: string;
}

/** 同一集的一组资源 */
export interface MeReleaseGroup {
  /** 归组键 */
  key: string;
  /** 标准化集数 */
  episodeNumber: number | null;
  /** 原始集数键 */
  episode: string | null;
  /** 默认展示的版本 */
  preferred: SubscriptionRelease;
  /** 其余版本，按时间倒序 */
  others: SubscriptionRelease[];
}

/** 番剧展示名 */
export function titleOf(entry: { nameCn: string; name: string; bgmId?: number }): string {
  if (entry.nameCn.trim() !== '') return entry.nameCn.trim();
  if (entry.name.trim() !== '') return entry.name.trim();
  return entry.bgmId === undefined ? '未命名' : `#${entry.bgmId}`;
}

/** 封面宽度下限：海报卡片在 2 倍屏要 400 像素 */
const COVER_WIDTH = 400;

/** 把 Bangumi 封面地址升到够卡片显示的尺寸 */
export function coverUrl(image: string | null | undefined): string | null {
  if (typeof image !== 'string' || image === '') return null;
  const match = /^(https:\/\/[^/]+\/)r\/(\d+)(\/.+)$/.exec(image);
  if (match === null) return image;
  const width = Number(match[2]);
  if (!Number.isFinite(width) || width >= COVER_WIDTH) return image;
  return `${match[1]}r/${COVER_WIDTH}${match[3]}`;
}

/** 年份文案 */
export function yearLabel(year: number | null | undefined): string {
  return typeof year === 'number' && Number.isFinite(year) ? `${year} 年` : '';
}

/** 体积文案 */
export function sizeLabel(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return '';
  const gb = bytes / 1024 / 1024 / 1024;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;
}

/** 字幕类型中文名 */
export function subtitleLabel(value: string | null): string {
  if (value === null || value === '') return '不限字幕';
  return SUBTITLE_LABELS[value] ?? value;
}

/** 集数文案 */
export function episodeLabel(episodeNumber: number | null, episode: string | null): string {
  if (episodeNumber !== null) return `第 ${episodeNumber} 集`;
  if (episode !== null && episode !== '') return `第 ${episode} 集`;
  return '集数未知';
}

/** 收藏与订阅合成海报墙 */
export function libraryTiles(
  items: readonly MyCollectionItem[],
  subscriptions: readonly SubscriptionItem[],
  records: readonly DownloadRecord[]
): MeTile[] {
  const subscriptionOf = new Map(subscriptions.map(item => [item.bgmId, item]));
  return items.map(item => {
    const subscription = subscriptionOf.get(item.subjectId) ?? null;
    return {
      bgmId: item.subjectId,
      name: item.name,
      nameCn: item.nameCn,
      image: coverUrl(item.image),
      year: item.year,
      collection: item,
      subscription,
      record: featuredRecordOf(records, item.subjectId),
      latestEpisode: latestEpisodeOf(subscription)
    };
  });
}

/** 订阅合成海报墙；收藏只用来补年份与封面 */
export function subscriptionTiles(
  subscriptions: readonly SubscriptionItem[],
  items: readonly MyCollectionItem[],
  records: readonly DownloadRecord[]
): MeTile[] {
  const collectionOf = new Map(items.map(item => [item.subjectId, item]));
  return subscriptions.map(item => {
    const collection = collectionOf.get(item.bgmId) ?? null;
    return {
      bgmId: item.bgmId,
      name: item.name !== '' ? item.name : (collection?.name ?? ''),
      nameCn: item.nameCn !== '' ? item.nameCn : (collection?.nameCn ?? ''),
      image: coverUrl(item.image ?? collection?.image ?? null),
      year: collection?.year ?? null,
      collection,
      subscription: item,
      record: featuredRecordOf(records, item.bgmId),
      latestEpisode: latestEpisodeOf(item)
    };
  });
}

/** 订阅里最新的集数 */
export function latestEpisodeOf(subscription: SubscriptionItem | null): number | null {
  if (subscription === null) return null;
  for (const release of subscription.releases) {
    if (release.episodeNumber !== null) return release.episodeNumber;
  }
  return null;
}

/** 一部番剧最近一条要展示的任务 */
export function featuredRecordOf(
  records: readonly DownloadRecord[],
  bgmId: number
): DownloadRecord | null {
  const mine = records.filter(record => record.bgmId === bgmId);
  return (
    mine.find(record => record.status === 'downloading') ??
    mine.find(record => record.status === 'submitted') ??
    mine.find(record => record.status === 'paused') ??
    mine.find(record => record.status === 'failed') ??
    mine[0] ??
    null
  );
}

/** 按资源 ID 找任务 */
export function recordOfRelease(
  records: readonly DownloadRecord[],
  releaseId: string
): DownloadRecord | null {
  return records.find(record => record.releaseId === releaseId) ?? null;
}

/** 任务是否还在推进或需要处理 */
export function isLiveRecord(record: DownloadRecord): boolean {
  return record.status !== 'completed' && record.status !== 'failed';
}

/** 按筛选条件过滤资源 */
export function filterReleases(
  releases: readonly SubscriptionRelease[],
  filter: MeReleaseFilter
): SubscriptionRelease[] {
  return releases.filter(release => {
    if (filter.group !== '' && release.groupName !== filter.group) return false;
    if (filter.resolution !== '' && release.resolution !== filter.resolution) return false;
    return true;
  });
}

/** 同一集的归组键 */
function groupKeyOf(release: SubscriptionRelease): string {
  if (release.episodeNumber !== null) return `n:${release.episodeNumber}`;
  if (release.episode !== null && release.episode !== '') return `e:${release.episode}`;
  return `r:${release.releaseId}`;
}

/** 同一集按偏好挑一个版本，其余折叠 */
export function groupByEpisode(
  releases: readonly SubscriptionRelease[],
  score: (release: SubscriptionRelease) => number
): MeReleaseGroup[] {
  const groups = new Map<string, SubscriptionRelease[]>();
  for (const release of releases) {
    const key = groupKeyOf(release);
    const bucket = groups.get(key);
    if (bucket === undefined) groups.set(key, [release]);
    else bucket.push(release);
  }
  const list: MeReleaseGroup[] = [];
  for (const [key, bucket] of groups) {
    const ranked = [...bucket].sort((left, right) => {
      const delta = score(right) - score(left);
      if (delta !== 0) return delta;
      return (right.publishedAt ?? 0) - (left.publishedAt ?? 0);
    });
    const head = ranked[0]!;
    list.push({
      key,
      episodeNumber: head.episodeNumber,
      episode: head.episode,
      preferred: head,
      others: ranked.slice(1)
    });
  }
  return list.sort((left, right) => {
    const leftEpisode = left.episodeNumber;
    const rightEpisode = right.episodeNumber;
    if (leftEpisode !== null && rightEpisode !== null) return rightEpisode - leftEpisode;
    if (leftEpisode !== null) return -1;
    if (rightEpisode !== null) return 1;
    return (right.preferred.publishedAt ?? 0) - (left.preferred.publishedAt ?? 0);
  });
}

/** 选区仍存在时保持，否则落到首个可用集 */
export function pickEpisodeKey(groups: readonly MeReleaseGroup[], current: string): string {
  if (groups.some(group => group.key === current)) return current;
  return groups[0]?.key ?? '';
}

/** 按体积升序排列副本，未知或非正数置尾 */
export function sortReleasesBySize(
  releases: readonly SubscriptionRelease[]
): SubscriptionRelease[] {
  return releases
    .map((release, index) => ({ release, index }))
    .sort((left, right) => {
      const leftSize = left.release.size;
      const rightSize = right.release.size;
      const leftValid = leftSize !== null && leftSize > 0;
      const rightValid = rightSize !== null && rightSize > 0;
      if (leftValid && rightValid) {
        if (leftSize !== rightSize) return leftSize - rightSize;
        return left.index - right.index;
      }
      if (leftValid) return -1;
      if (rightValid) return 1;
      return left.index - right.index;
    })
    .map(item => item.release);
}

/** 一条资源是否命中订阅规则 */
export function matchesSubscription(
  release: SubscriptionRelease,
  subscription: SubscriptionItem | null
): boolean {
  const config = subscription?.download ?? null;
  if (!config?.enabled) return false;
  const normalize = (value: string | null): string =>
    (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const words = (value: string): string[] =>
    value
      .toLowerCase()
      .split(/[,，、\s]+/)
      .filter(Boolean);
  if (config.groupName !== null && normalize(release.groupName) !== normalize(config.groupName))
    return false;
  if (
    config.resolution !== null &&
    normalize(release.resolution).replaceAll(' ', '') !==
      normalize(config.resolution).replaceAll(' ', '')
  )
    return false;
  if (
    config.subtitle !== null &&
    (release.subtitle ?? '').toUpperCase() !== config.subtitle.toUpperCase()
  )
    return false;
  const title = release.title.toLowerCase();
  return (
    words(config.includeKeywords).every(word => title.includes(word)) &&
    !words(config.excludeKeywords).some(word => title.includes(word))
  );
}

/** 任务状态的语气 */
export type MeTone = 'active' | 'paused' | 'done' | 'failed';

/** 状态对应语气 */
export function toneOf(status: DownloadRecord['status']): MeTone {
  if (status === 'downloading' || status === 'submitted') return 'active';
  if (status === 'paused') return 'paused';
  if (status === 'completed') return 'done';
  return 'failed';
}

/** 订阅规则的一行摘要 */
export function subscriptionSummary(subscription: SubscriptionItem): string {
  const config = subscription.download;
  if (!config?.enabled) return '仅订阅资源，按需手动下载';
  const scope =
    config.scope === 'future'
      ? '仅新集'
      : config.scope === 'latest'
        ? '最新一集起'
        : `第 ${config.startEpisode ?? 1} 集起`;
  return [
    '自动下载',
    config.groupName ?? '不限字幕组',
    config.resolution ?? '不限分辨率',
    scope
  ].join(' · ');
}

/** 规则模式的文案 */
export function modeLabel(enabled: boolean): string {
  return enabled ? '自动下载' : '仅订阅资源';
}
