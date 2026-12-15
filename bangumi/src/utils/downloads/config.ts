/**
 * 订阅快照与下载规则
 *
 * 职责：规整下载规则、把 AniBT 应答压成订阅快照。
 * 边界：纯函数；读写订阅文件在 web 域。
 */
import type {
  DownloadScope,
  SubscriptionDownloadConfig,
  SubscriptionDownloadRule,
  SubscriptionItem,
  SubscriptionPayload,
  SubscriptionRelease
} from '@bgm/contract';

import { normalizeEpisodeNumber, seriesMapOf, type AnibtResources } from '../anibt/index.js';
import { parseEpisode } from './matcher.js';

/** 每部番保留的展示资源条数 */
export const RELEASE_LIMIT = 3;

/** 合法下载范围 */
const SCOPES: readonly DownloadScope[] = ['future', 'latest', 'from'];

/** 取一个可空字符串 */
function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** 取一个可空整数 */
function nullableInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** 规整下载规则；形状不合法返回 null */
export function normalizeDownloadRule(raw: unknown): SubscriptionDownloadRule | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const scope = SCOPES.find(candidate => candidate === row.scope) ?? 'future';
  return {
    enabled: row.enabled === true,
    groupName: nullableText(row.groupName),
    resolution: nullableText(row.resolution),
    subtitle: nullableText(row.subtitle),
    scope,
    startEpisode: nullableInteger(row.startEpisode),
    savePath: nullableText(row.savePath),
    includeKeywords: typeof row.includeKeywords === 'string' ? row.includeKeywords : '',
    excludeKeywords: typeof row.excludeKeywords === 'string' ? row.excludeKeywords : ''
  };
}

/** 规整落盘下载配置；缺规则返回 null */
export function normalizeDownloadConfig(raw: unknown): SubscriptionDownloadConfig | null {
  const rule = normalizeDownloadRule(raw);
  if (rule === null) return null;
  const row = raw as Record<string, unknown>;
  const baseline = Array.isArray(row.baselineReleaseIds)
    ? row.baselineReleaseIds.filter(
        (item): item is string => typeof item === 'string' && item !== ''
      )
    : [];
  return {
    ...rule,
    baselineReleaseIds: baseline.slice(0, 1000),
    baselineAt: typeof row.baselineAt === 'number' ? row.baselineAt : null,
    initializedAt: typeof row.initializedAt === 'number' ? row.initializedAt : null
  };
}

/** 把规则变成一份新配置；基线由调用方按下载范围填 */
export function configFromRule(
  rule: SubscriptionDownloadRule,
  baselineReleaseIds: readonly string[],
  baselineAt: number | null,
  initializedAt: number | null
): SubscriptionDownloadConfig {
  return {
    ...rule,
    baselineReleaseIds: [...baselineReleaseIds],
    baselineAt,
    initializedAt
  };
}

/** 资源字段裁剪：时间按毫秒存 */
export function releaseOf(raw: SubscriptionRelease): SubscriptionRelease {
  return {
    releaseId: raw.releaseId,
    title: raw.title,
    episode: raw.episode ?? null,
    episodeNumber: raw.episodeNumber ?? null,
    size: raw.size ?? null,
    magnet: raw.magnet ?? null,
    groupName: raw.groupName ?? null,
    resolution: raw.resolution ?? null,
    subtitle: raw.subtitle ?? null,
    publishedAt: raw.publishedAt ?? null
  };
}

/** 把 AniBT 应答压成订阅卡片用的快照 */
export function snapshotOf(resources: AnibtResources): {
  state: SubscriptionItem['state'];
  releases: SubscriptionRelease[];
} {
  if (resources.state === 'not_found') return { state: 'not_found', releases: [] };
  if (resources.state === 'no_resources') return { state: 'no_resources', releases: [] };
  const ranges = seriesMapOf(resources);
  const releases = resources.groups
    .flatMap(group => group.items.map(release => ({ release, groupName: group.name })))
    .sort((left, right) => (right.release.publishedAt ?? 0) - (left.release.publishedAt ?? 0))
    .slice(0, RELEASE_LIMIT)
    .map(({ release, groupName }) => {
      const parsed = parseEpisode(release.episodeKey, release.title);
      return releaseOf({
        releaseId: release.releaseId,
        title: release.title,
        episode: release.episodeKey,
        episodeNumber: parsed === null ? null : normalizeEpisodeNumber(parsed, ranges),
        size: release.size,
        magnet: release.magnet,
        groupName,
        resolution: release.resolution,
        subtitle: release.subtitle,
        publishedAt: release.publishedAt
      });
    });
  return { state: 'ok', releases };
}

/** 把一份 AniBT 应答合进订阅项 */
export function withSnapshot(
  item: SubscriptionItem,
  resources: AnibtResources,
  checkedAt: number
): SubscriptionItem {
  const snapshot = snapshotOf(resources);
  return {
    ...item,
    state: snapshot.state,
    releases: snapshot.releases,
    lastCheckedAt: checkedAt,
    lastError: null
  };
}

/** 由入参造一条空订阅；名称与封面缺省按空处理 */
export function baseSubscriptionItem(payload: SubscriptionPayload): SubscriptionItem {
  return {
    bgmId: payload.bgmId,
    name: (payload.name ?? '').trim(),
    nameCn: (payload.nameCn ?? '').trim(),
    image: payload.image ?? null,
    addedAt: Date.now(),
    lastCheckedAt: null,
    state: 'failed',
    download: null,
    lastError: null,
    releases: []
  };
}

/** 对外投影：去掉只服务去重的资源基线，避免回给页面或模型 */
export function publicSubscription(item: SubscriptionItem): SubscriptionItem {
  if (item.download === null) return item;
  return {
    ...item,
    download: { ...item.download, baselineReleaseIds: [] }
  };
}
