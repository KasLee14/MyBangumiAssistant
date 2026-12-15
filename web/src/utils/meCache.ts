/**
 * 我的 Bangumi 本地缓存
 *
 * 职责：读写收藏与订阅的最近一次结果，供首屏直接展示。
 * 边界：不改 store；灌入与回写由 create.ts 的初始化与订阅触发。
 */
import type { MyCollectionsView, SubscriptionItem } from '../types/protocol';

/** 收藏缓存键 */
const COLLECTIONS_KEY = 'bgm-assistant.me-collections.v1';
/** 订阅缓存键 */
const SUBSCRIPTIONS_KEY = 'bgm-assistant.me-subscriptions.v1';
/** 结构版本；字段变化时递增，旧缓存自动作废 */
const VERSION = 1;
/** 缓存有效期 */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** 订阅缓存上限 */
const MAX_SUBSCRIPTIONS = 500;

/** 落盘结构 */
interface Cache<T> {
  /** 结构版本 */
  version: number;
  /** 写入时间戳 */
  savedAt: number;
  /** 缓存内容 */
  value: T;
}

/** 读回任意缓存；版本、时效、结构不符都按空处理 */
function read<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const cache = parsed as Partial<Cache<T>>;
    if (cache.version !== VERSION || typeof cache.savedAt !== 'number') return null;
    if (Date.now() - cache.savedAt > MAX_AGE_MS) return null;
    return cache.value ?? null;
  } catch {
    return null;
  }
}

/** 写回任意缓存，失败不抛 */
function write<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    const cache: Cache<T> = { version: VERSION, savedAt: Date.now(), value };
    window.localStorage.setItem(key, JSON.stringify(cache));
  } catch {
    /* 忽略写入失败 */
  }
}

/** 判断收藏视图结构完整 */
function collectionsOk(value: unknown): value is MyCollectionsView {
  if (value === null || typeof value !== 'object') return false;
  const row = value as Partial<MyCollectionsView>;
  const lane = (item: unknown): boolean =>
    item !== null && typeof item === 'object' && Array.isArray((item as { items?: unknown }).items);
  return (
    (row.username === null || typeof row.username === 'string') &&
    typeof row.fetchedAt === 'number' &&
    lane(row.doing) &&
    lane(row.wish)
  );
}

/** 读回收藏缓存 */
export function loadCachedCollections(): MyCollectionsView | null {
  const value = read<MyCollectionsView>(COLLECTIONS_KEY);
  return collectionsOk(value) ? value : null;
}

/** 写回收藏缓存 */
export function saveCachedCollections(view: MyCollectionsView): void {
  write(COLLECTIONS_KEY, view);
}

/** 判断订阅数组中每一项都有 bgmId */
function subscriptionsOk(value: unknown): value is SubscriptionItem[] {
  return (
    Array.isArray(value) &&
    value.every(
      item =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as SubscriptionItem).bgmId === 'number'
    )
  );
}

/** 读回订阅缓存 */
export function loadCachedSubscriptions(): SubscriptionItem[] | null {
  const value = read<SubscriptionItem[]>(SUBSCRIPTIONS_KEY);
  return subscriptionsOk(value) ? value.slice(0, MAX_SUBSCRIPTIONS) : null;
}

/** 写回订阅缓存 */
export function saveCachedSubscriptions(items: readonly SubscriptionItem[]): void {
  write(SUBSCRIPTIONS_KEY, items.slice(0, MAX_SUBSCRIPTIONS));
}

/** 清空收藏与订阅缓存；切换或清除账号时用 */
export function clearMeCache(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(COLLECTIONS_KEY);
    window.localStorage.removeItem(SUBSCRIPTIONS_KEY);
  } catch {
    /* 忽略清理失败 */
  }
}
