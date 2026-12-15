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
import {
  baseSubscriptionItem,
  configFromRule,
  normalizeDownloadConfig,
  publicSubscription,
  releaseOf,
  withSnapshot
} from '../downloads/index.js';
import { AppError } from '../error/index.js';
import { readProfile } from './profile.js';

/** 订阅文件名，与 profile 同目录 */
const SUBSCRIPTIONS_FILE = 'bgm-subscriptions.json';

/** 订阅总条数上限 */
const MAX_ITEMS = 500;

/** 展示资源条数上限，与快照裁剪一致 */
const RELEASE_LIMIT = 3;

/** 串行刷新间隔，留出 AniBT 30 次/分钟的余量 */
const REFRESH_GAP_MS = 1500;

/** 存储形状版本 */
const VERSION = 1;

/** 取一个可空字符串 */
function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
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
    download: normalizeDownloadConfig(row.download),
    lastError: nullableText(row.lastError),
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
  return withSnapshot(item, resources, Date.now());
}

/** 读本机账号与订阅 */
export function subscriptionsView(agentDir: string): SubscriptionsView {
  return {
    username: readProfile(agentDir),
    items: readSubscriptions(agentDir).map(publicSubscription),
    fetchedAt: Date.now()
  };
}

/**
 * 新增普通订阅：拉一次 AniBT 存快照后落盘。
 *
 * 自动下载走 downloads 域，由它建立资源基线并立即检查。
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
    ...baseSubscriptionItem(payload),
    download:
      payload.download?.enabled !== true ? null : configFromRule(payload.download, [], null, null)
  };
  let next: SubscriptionItem;
  try {
    next = await refreshItem(base);
  } catch {
    next = base;
  }
  const merged = items.some(item => item.bgmId === bgmId)
    ? items.map(item =>
        item.bgmId === bgmId
          ? {
              ...next,
              addedAt: item.addedAt,
              download: payload.download === undefined ? item.download : next.download
            }
          : item
      )
    : [next, ...items].slice(0, MAX_ITEMS);
  writeSubscriptions(agentDir, merged);
  return next;
}

/** 替换一条订阅；不存在返回 false */
export function updateSubscription(agentDir: string, item: SubscriptionItem): boolean {
  const items = readSubscriptions(agentDir);
  if (!items.some(entry => entry.bgmId === item.bgmId)) return false;
  writeSubscriptions(
    agentDir,
    items.map(entry => (entry.bgmId === item.bgmId ? item : entry))
  );
  return true;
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
 * 自动下载不在这里执行，避免模型工具顺带把任务推进下载队列。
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
    } catch (error) {
      updated.push({
        ...item,
        state: 'failed',
        lastCheckedAt: Date.now(),
        lastError: error instanceof Error ? error.message : '刷新失败。'
      });
      failed += 1;
    }
    if (updated.length < items.length)
      await new Promise(resolve => setTimeout(resolve, REFRESH_GAP_MS));
  }
  writeSubscriptions(agentDir, updated);
  return { items: updated.map(publicSubscription), refreshed, failed, downloaded: 0 };
}
