/**
 * AniBT 资源客户端
 *
 * 职责：按 bgmId 查询字幕组与最近资源，把应答裁剪成类型。
 * 边界：只发 HTTP 与判错；订阅存储与投影在 web/subscriptions.ts。
 */
import {
  fetch as undiciFetch,
  type RequestInit as UndiciRequestInit,
  type Response as UndiciResponse
} from 'undici';

import { BangumiError } from '../bangumi/errors.js';
import { AutoProxyManager } from '../bangumi/proxy.js';
import type { AnibtGroup, AnibtRelease, AnibtResources } from './types.js';

/** AniBT 站点根地址 */
const ANIBT_ORIGIN = 'https://anibt.net';

/** 可识别的项目 UA */
const USER_AGENT = 'my-bangumi-assistant/0.2.0 (local; https://bgm.tv/)';

/** 单次请求超时 */
const TIMEOUT_MS = 20_000;

/** 一个字幕组最多保留的资源条数 */
const GROUP_ITEM_LIMIT = 3;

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

/** 按代理与超时取回 JSON */
async function fetchJson(
  url: string,
  signal: AbortSignal | undefined
): Promise<{ status: number; body: unknown }> {
  const proxy = new AutoProxyManager();
  try {
    const resolved = await proxy.getDispatcher(url);
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
    const init: UndiciRequestInit = {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: combined,
      ...(resolved.dispatcher === undefined ? {} : { dispatcher: resolved.dispatcher })
    };
    let response: UndiciResponse;
    try {
      response = await undiciFetch(url, init);
    } catch (error) {
      if (signal?.aborted === true) {
        throw new BangumiError('BGM_TIMEOUT', 'AniBT 查询已被调用方取消。', { cause: error });
      }
      if (timeout.aborted) {
        throw new BangumiError('BGM_TIMEOUT', `AniBT 查询超时（>${TIMEOUT_MS}ms）。`, {
          cause: error,
          hint:
            resolved.proxyUrl === null
              ? '当前为直连模式；AniBT 在部分网络下需要系统代理。'
              : `当前通过 ${resolved.source} 代理（${resolved.proxyUrl}）访问，请检查代理节点。`
        });
      }
      throw new BangumiError('BGM_NETWORK_ERROR', '无法访问 AniBT。', { cause: error });
    }
    const body: unknown = await response.json().catch(() => null);
    return { status: response.status, body };
  } finally {
    await proxy.close();
  }
}

/**
 * 按 bgmId 查询资源。
 *
 * 404 一律视为未收录（AniBT 的 404 就是找不到该番）；其余非 2xx 抛错，
 * 由调用方决定保留旧快照。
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
  if (groups.every(group => group.items.length === 0)) {
    return { state: 'no_resources', groups: [] };
  }
  return { state: 'ok', groups };
}
