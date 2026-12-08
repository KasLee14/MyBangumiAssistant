/**
 * 本地订阅
 *
 * 职责：读写 bgm-subscriptions.json，按 bgmId 拉 AniBT 快照。
 * 边界：只写本机文件，不写 Bangumi 账户；网络只在 add/refresh 时发生。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type {
  SubscriptionItem,
  SubscriptionPayload,
  SubscriptionRefreshView,
  SubscriptionRelease,
  SubscriptionsView
} from '@bgm/contract';

import { fetchAnimeResources } from '../anibt/index.js';
import { AppError } from '../error/index.js';
import { readProfile } from './profile.js';

/** 订阅文件名，与 profile 同目录 */
const SUBSCRIPTIONS_FILE = 'bgm-subscriptions.json';

/** 订阅总条数上限 */
const MAX_ITEMS = 500;

/** 每部番保留的资源条数 */
const RELEASE_LIMIT = 3;

/** 串行刷新间隔，留出 AniBT 30 次/分钟的余量 */
const REFRESH_GAP_MS = 1500;

/** 存储形状版本 */
const VERSION = 1;

/** 资源字段裁剪：时间按毫秒存 */
function releaseOf(raw: SubscriptionRelease): SubscriptionRelease {
  return {
    releaseId: raw.releaseId,
    title: raw.title,
    episode: raw.episode ?? null,
    size: raw.size ?? null,
    magnet: raw.magnet ?? null,
    groupName: raw.groupName ?? null,
    resolution: raw.resolution ?? null,
    subtitle: raw.subtitle ?? null,
    publishedAt: raw.publishedAt ?? null
  };
}

/** 读一条订阅；字段不全时返回 null */
function itemOf(raw: unknown): SubscriptionItem | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const bgmId =
    typeof row.bgmId === 'number' && Number.isInteger(row.bgmId) && row.bgmId > 0
      ? row.bgmId
      : null;
  if (bgmId === null) return null;
  const state =
    row.state === 'ok' ||
    row.state === 'no_resources' ||
    row.state === 'not_found' ||
    row.state === 'failed'
      ? row.state
      : 'failed';
  const releases = Array.isArray(row.releases)
    ? row.releases
        .filter(
          (entry): entry is SubscriptionRelease =>
            entry !== null &&
            typeof entry === 'object' &&
            typeof (entry as SubscriptionRelease).releaseId === 'string'
        )
        .map(releaseOf)
        .slice(0, RELEASE_LIMIT)
    : [];
  return {
    bgmId,
    name: typeof row.name === 'string' ? row.name : '',
    nameCn: typeof row.nameCn === 'string' ? row.nameCn : '',
    image: typeof row.image === 'string' && row.image !== '' ? row.image : null,
    addedAt: typeof row.addedAt === 'number' ? row.addedAt : Date.now(),
    lastCheckedAt: typeof row.lastCheckedAt === 'number' ? row.lastCheckedAt : null,
    state,
    releases
  };
}

/** 读本机订阅；文件缺失或损坏返回空列表 */
export function readSubscriptions(agentDir: string): SubscriptionItem[] {
  const path = join(agentDir, SUBSCRIPTIONS_FILE);
  if (!existsSync(path)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf-8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    const items = (parsed as Record<string, unknown>).items;
    if (!Array.isArray(items)) return [];
    return items
      .map(itemOf)
      .filter((item): item is SubscriptionItem => item !== null)
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

/** 写本机订阅；失败抛错、不改原文件 */
export function writeSubscriptions(agentDir: string, items: readonly SubscriptionItem[]): void {
  const path = join(agentDir, SUBSCRIPTIONS_FILE);
  try {
    writeFileSync(path, `${JSON.stringify({ version: VERSION, items }, null, 2)}\n`, 'utf-8');
  } catch (error) {
    throw new AppError(
      'SUBSCRIPTION_WRITE_FAILED',
      `写入订阅失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/** 拉一次 AniBT，更新单条订阅；失败保留旧快照 */
async function refreshItem(item: SubscriptionItem): Promise<SubscriptionItem> {
  const resources = await fetchAnimeResources(item.bgmId);
  const checkedAt = Date.now();
  if (resources.state === 'not_found') {
    return { ...item, state: 'not_found', releases: [], lastCheckedAt: checkedAt };
  }
  if (resources.state === 'no_resources') {
    return { ...item, state: 'no_resources', releases: [], lastCheckedAt: checkedAt };
  }
  const releases = resources.groups
    .flatMap(group => group.items.map(release => ({ release, groupName: group.name })))
    .sort((left, right) => (right.release.publishedAt ?? 0) - (left.release.publishedAt ?? 0))
    .slice(0, RELEASE_LIMIT)
    .map(({ release, groupName }) =>
      releaseOf({
        releaseId: release.releaseId,
        title: release.title,
        episode: release.episodeKey,
        size: release.size,
        magnet: release.magnet,
        groupName,
        resolution: release.resolution,
        subtitle: release.subtitle,
        publishedAt: release.publishedAt
      })
    );
  return { ...item, state: 'ok', releases, lastCheckedAt: checkedAt };
}

/** 读本机账号与订阅 */
export function subscriptionsView(agentDir: string): SubscriptionsView {
  return {
    username: readProfile(agentDir),
    items: readSubscriptions(agentDir),
    fetchedAt: Date.now()
  };
}

/**
 * 新增订阅：先拉一次 AniBT 存快照，再落盘。
 *
 * 拉取失败也写入 `failed` 状态，避免用户点了订阅却什么都不发生。
 */
export async function addSubscription(
  agentDir: string,
  payload: SubscriptionPayload
): Promise<SubscriptionItem> {
  const bgmId = payload.bgmId;
  if (!Number.isInteger(bgmId) || bgmId <= 0) {
    throw new AppError('INVALID_INPUT', 'bgmId 必须是正整数。');
  }
  const items = readSubscriptions(agentDir);
  const base: SubscriptionItem = {
    bgmId,
    name: (payload.name ?? '').trim(),
    nameCn: (payload.nameCn ?? '').trim(),
    image: payload.image ?? null,
    addedAt: Date.now(),
    lastCheckedAt: null,
    state: 'failed',
    releases: []
  };
  let next: SubscriptionItem;
  try {
    next = await refreshItem(base);
  } catch {
    next = base;
  }
  const merged = items.some(item => item.bgmId === bgmId)
    ? items.map(item => (item.bgmId === bgmId ? { ...next, addedAt: item.addedAt } : item))
    : [next, ...items].slice(0, MAX_ITEMS);
  writeSubscriptions(agentDir, merged);
  return next;
}

/** 删除订阅；返回是否真的删掉 */
export function removeSubscription(agentDir: string, bgmId: number): boolean {
  const items = readSubscriptions(agentDir);
  const next = items.filter(item => item.bgmId !== bgmId);
  if (next.length === items.length) return false;
  writeSubscriptions(agentDir, next);
  return true;
}

/**
 * 手动刷新：按上次检查时间从旧到新，刷新前 `limit` 条。
 *
 * 单条失败保留旧快照并记 `failed`，不阻塞其余；串行留出限流余量。
 */
export async function refreshSubscriptions(
  agentDir: string,
  limit = 10
): Promise<SubscriptionRefreshView> {
  const items = readSubscriptions(agentDir);
  const size = Math.max(1, Math.min(limit, 30));
  const targets = [...items]
    .sort((left, right) => (left.lastCheckedAt ?? 0) - (right.lastCheckedAt ?? 0))
    .slice(0, size);
  const targetIds = new Set(targets.map(item => item.bgmId));
  let refreshed = 0;
  let failed = 0;
  const updated: SubscriptionItem[] = [];
  for (const item of items) {
    if (!targetIds.has(item.bgmId)) {
      updated.push(item);
      continue;
    }
    try {
      updated.push(await refreshItem(item));
      refreshed += 1;
    } catch {
      updated.push({ ...item, state: 'failed', lastCheckedAt: Date.now() });
      failed += 1;
    }
    if (updated.length < items.length)
      await new Promise(resolve => setTimeout(resolve, REFRESH_GAP_MS));
  }
  writeSubscriptions(agentDir, updated);
  return { items: updated, refreshed, failed };
}
