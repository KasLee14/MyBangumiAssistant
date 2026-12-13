/**
 * AniBT 资源客户端
 *
 * 职责：按 bgmId 查询字幕组与最近资源，并取公开种子文件。
 * 边界：只发 HTTP 与判错；订阅存储与投影在 web/subscriptions.ts。
 */
import {
  fetch as undiciFetch,
  type RequestInit as UndiciRequestInit,
  type Response as UndiciResponse
} from 'undici';

import { BangumiError } from '../bangumi/errors.js';
import { AutoProxyManager } from '../bangumi/proxy.js';
import { AppError } from '../error/index.js';
import type { AnibtGroup, AnibtRelease, AnibtResources, AnibtSeriesRange } from './types.js';

/** AniBT 站点根地址 */
const ANIBT_ORIGIN = 'https://anibt.net';

/** 可识别的项目 UA */
const USER_AGENT = 'my-bangumi-assistant/0.2.0 (local; https://bgm.tv/)';

/** 单次 JSON 请求超时 */
const TIMEOUT_MS = 20_000;

/** 种子下载超时 */
const TORRENT_TIMEOUT_MS = 30_000;

/** 一个字幕组最多保留的资源条数，与上游上限一致 */
const GROUP_ITEM_LIMIT = 30;

/** 种子文件最小长度，低于它不可能带 info 字典 */
const MIN_TORRENT_BYTES = 20;

/** 取一个字段的字符串值 */
function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** 取一个字段的数值 */
function number(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** 一条资源的字段裁剪 */
function releaseOf(raw: unknown): AnibtRelease | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const releaseId = text(row.releaseId);
  const title = text(row.title);
  if (releaseId === null || title === null) return null;
  return {
    releaseId,
    title,
    size: number(row.size),
    magnet: text(row.magnet),
    episodeKey: text(row.episodeKey),
    resolution: text(row.resolution),
    subtitle: text(row.subtitle),
    publishedAt: number(row.publishedAt)
  };
}

/** 一个字幕组的字段裁剪 */
function groupOf(raw: unknown): AnibtGroup | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const slug = text(row.slug);
  const name = text(row.name);
  if (slug === null || name === null) return null;
  const items = Array.isArray(row.items)
    ? row.items
        .map(releaseOf)
        .filter((item): item is AnibtRelease => item !== null)
        .slice(0, GROUP_ITEM_LIMIT)
    : [];
  return { slug, name, items };
}

/** 一条系列编号对照 */
function seriesRangeOf(raw: unknown): AnibtSeriesRange | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const seriesFrom = number(row.seriesFrom);
  const seriesTo = number(row.seriesTo);
  const episodeFrom = number(row.episodeFrom);
  if (seriesFrom === null || seriesTo === null || episodeFrom === null) return null;
  return {
    seriesFrom: Math.trunc(seriesFrom),
    seriesTo: Math.trunc(seriesTo),
    episodeFrom: Math.trunc(episodeFrom)
  };
}

/** 按代理与超时发一次请求 */
async function request(
  url: string,
  accept: string,
  timeoutMs: number,
  signal: AbortSignal | undefined
): Promise<UndiciResponse> {
  const proxy = new AutoProxyManager();
  try {
    const resolved = await proxy.getDispatcher(url);
    const timeout = AbortSignal.timeout(timeoutMs);
    const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
    const init: UndiciRequestInit = {
      headers: { 'User-Agent': USER_AGENT, Accept: accept },
      signal: combined,
      ...(resolved.dispatcher === undefined ? {} : { dispatcher: resolved.dispatcher })
    };
    try {
      return await undiciFetch(url, init);
    } catch (error) {
      if (signal?.aborted === true) {
        throw new BangumiError('BGM_TIMEOUT', 'AniBT 查询已被调用方取消。', { cause: error });
      }
      if (timeout.aborted) {
        throw new BangumiError('BGM_TIMEOUT', `AniBT 查询超时（>${timeoutMs}ms）。`, {
          cause: error,
          hint:
            resolved.proxyUrl === null
              ? '当前为直连模式；AniBT 在部分网络下需要系统代理。'
              : `当前通过 ${resolved.source} 代理（${resolved.proxyUrl}）访问，请检查代理节点。`
        });
      }
      throw new BangumiError('BGM_NETWORK_ERROR', '无法访问 AniBT。', { cause: error });
    }
  } finally {
    await proxy.close();
  }
}

/** 按代理与超时取回 JSON */
async function fetchJson(
  url: string,
  signal: AbortSignal | undefined
): Promise<{ status: number; body: unknown }> {
  const response = await request(url, 'application/json', TIMEOUT_MS, signal);
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

/**
 * 按 bgmId 查询资源。
 *
 * 404 一律视为未收录（AniBT 的 404 就是找不到该番）；其余非 2xx 抛错，
 * 由调用方决定保留旧快照。每组最多 30 条，订阅卡片只展示最近几条。
 */
export async function fetchAnimeResources(
  bgmId: number,
  signal?: AbortSignal
): Promise<AnibtResources> {
  const url = `${ANIBT_ORIGIN}/api/anime/groups?bgmId=${encodeURIComponent(String(bgmId))}`;
  const { status, body } = await fetchJson(url, signal);
  const record =
    body !== null && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  if (status === 404) {
    return { state: 'not_found', groups: [] };
  }
  if (status !== 200) {
    const error =
      record.error !== null && typeof record.error === 'object'
        ? (record.error as Record<string, unknown>)
        : {};
    const code = typeof error.code === 'string' ? error.code : '';
    throw new BangumiError(
      'BGM_UPSTREAM_ERROR',
      `AniBT 查询失败（HTTP ${status}${code === '' ? '' : ` ${code}`}）。`,
      { status }
    );
  }
  const data =
    record.data !== null && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : {};
  const groups = Array.isArray(data.groups)
    ? data.groups.map(groupOf).filter((group): group is AnibtGroup => group !== null)
    : [];
  const seriesNumberMap = Array.isArray(data.seriesNumberMap)
    ? data.seriesNumberMap
        .map(seriesRangeOf)
        .filter((range): range is AnibtSeriesRange => range !== null)
    : [];
  if (groups.every(group => group.items.length === 0)) {
    return { state: 'no_resources', groups: [] };
  }
  return { state: 'ok', groups, seriesNumberMap };
}

/**
 * 取一条资源的公开种子文件。
 *
 * 404 / 503 / 非 torrent 正文返回 null，让调用方回退磁力；网络层错误照常抛出。
 */
export async function fetchTorrent(
  releaseId: string,
  signal?: AbortSignal
): Promise<Buffer | null> {
  if (!/^[A-Za-z0-9_-]+$/.test(releaseId)) {
    throw new AppError('INVALID_INPUT', '资源 ID 不合法。');
  }
  const url = `${ANIBT_ORIGIN}/api/torrent/${encodeURIComponent(releaseId)}.torrent`;
  const response = await request(url, 'application/x-bittorrent', TORRENT_TIMEOUT_MS, signal);
  if (!response.ok) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.length >= MIN_TORRENT_BYTES && bytes[0] === 0x64 ? bytes : null;
}
