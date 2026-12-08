/**
 * 蜜柑搜索客户端
 *
 * 职责：请求蜜柑搜索页并把 HTML 交给解析器。
 * 边界：只发 HTTP 与判错；字段投影在 parse.ts。
 */
import {
  fetch as undiciFetch,
  type RequestInit as UndiciRequestInit,
  type Response as UndiciResponse
} from 'undici';

import { BangumiError } from '../bangumi/errors.js';
import { AutoProxyManager } from '../bangumi/proxy.js';
import { parseSearchHtml } from './parse.js';
import type { MikanSearchResult } from './types.js';

/** 蜜柑站点根地址 */
const MIKAN_ORIGIN = 'https://mikanani.me';

/** 浏览器 UA，避免被站点拦截 */
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** 单次请求超时 */
const TIMEOUT_MS = 15_000;

/** 按代理与超时取回 HTML */
async function fetchHtml(url: string, signal: AbortSignal | undefined): Promise<string> {
  const proxy = new AutoProxyManager();
  try {
    const resolved = await proxy.getDispatcher(url);
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
    const init: UndiciRequestInit = {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      },
      signal: combined,
      ...(resolved.dispatcher === undefined ? {} : { dispatcher: resolved.dispatcher })
    };
    let response: UndiciResponse;
    try {
      response = await undiciFetch(url, init);
    } catch (error) {
      if (signal?.aborted === true) {
        throw new BangumiError('BGM_TIMEOUT', '蜜柑搜索已被调用方取消。', { cause: error });
      }
      if (timeout.aborted) {
        throw new BangumiError('BGM_TIMEOUT', `蜜柑搜索超时（>${TIMEOUT_MS}ms）。`, {
          cause: error,
          hint:
            resolved.proxyUrl === null
              ? '当前为直连模式；蜜柑计划在部分网络下需要系统代理或 TUN 模式。'
              : `当前通过 ${resolved.source} 代理（${resolved.proxyUrl}）访问，请检查代理节点。`
        });
      }
      throw new BangumiError('BGM_NETWORK_ERROR', '无法访问蜜柑计划。', { cause: error });
    }
    if (!response.ok) {
      throw new BangumiError('BGM_UPSTREAM_ERROR', `蜜柑搜索失败（HTTP ${response.status}）。`, {
        status: response.status
      });
    }
    return await response.text();
  } finally {
    await proxy.close();
  }
}

/** 按关键词搜索蜜柑计划 */
export async function searchMikan(query: string, signal?: AbortSignal): Promise<MikanSearchResult> {
  const trimmed = query.trim();
  if (trimmed === '') return { query: '', bangumis: [], releases: [] };
  const url = `${MIKAN_ORIGIN}/Home/Search?searchstr=${encodeURIComponent(trimmed)}`;
  const html = await fetchHtml(url, signal);
  const result = parseSearchHtml(html, trimmed);
  if (result.releases.length === 0 && result.bangumis.length === 0 && !/<table/i.test(html)) {
    throw new BangumiError('INVALID_RESPONSE', '蜜柑搜索页结构与预期不符，未解析出任何结果。', {
      hint: '站点可能已改版，需要更新 bangumi/src/utils/mikan/parse.ts 的选择器。'
    });
  }
  return result;
}
