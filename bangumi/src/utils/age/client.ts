/**
 * AGE 页面客户端
 *
 * 职责：按允许的路径抓取搜索页或详情页并限制体积与超时。
 * 边界：只发 GET；不读 cookie、不执行脚本、不跟随站外重定向。
 */
import {
  fetch as undiciFetch,
  type RequestInit as UndiciRequestInit,
  type Response as UndiciResponse
} from 'undici';

import { AutoProxyManager } from '../proxy/index.js';
import { AGE_ORIGIN, isVerificationHtml } from './parser.js';

/** 单次页面请求超时 */
const TIMEOUT_MS = 15_000;

/** 响应体上限：2 MiB */
const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** 最多跟随的重定向次数 */
const MAX_REDIRECTS = 3;

/** 浏览器 UA，避免站点按脚本客户端拦截 */
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** 期望的目标页面 */
export type AgePageExpect =
  { readonly kind: 'search' } | { readonly kind: 'detail'; readonly ageId: string };

/** 抓取选项 */
export interface AgeFetchOptions {
  /** 期望的页面种类与条目 */
  readonly expect: AgePageExpect;
  /** 调用方取消信号 */
  readonly signal?: AbortSignal;
}

/** 抓取结果的错误类别 */
export type AgeErrorKind = 'timeout' | 'blocked' | 'network' | 'parse';

/** AGE 页面抓取错误 */
export class AgeError extends Error {
  /** 失败类别 */
  readonly kind: AgeErrorKind;

  constructor(kind: AgeErrorKind, message: string) {
    super(message);
    this.name = 'AgeError';
    this.kind = kind;
  }
}

/** 页面客户端接口，便于测试替换 */
export interface AgePageClient {
  /** 抓取一页 HTML */
  fetchPage(url: string, options: AgeFetchOptions): Promise<string>;
}

/** 可注入的 fetch 形状 */
export type AgeFetchImpl = typeof undiciFetch;

/** 校验初始地址属于允许的路径 */
function validRequestUrl(url: URL, expect: AgePageExpect): boolean {
  if (url.protocol !== 'https:' || url.origin !== AGE_ORIGIN) return false;
  if (url.username !== '' || url.password !== '') return false;
  if (expect.kind === 'search') return /^\/search\/?$/.test(url.pathname);
  return url.pathname === `/detail/${expect.ageId}` || url.pathname === `/detail/${expect.ageId}/`;
}

/** 校验重定向目标仍在同一作品与同一种页面 */
function validRedirectUrl(url: URL, expect: AgePageExpect): boolean {
  if (url.protocol !== 'https:' || url.origin !== AGE_ORIGIN) return false;
  if (url.username !== '' || url.password !== '') return false;
  if (expect.kind === 'search') return /^\/search\/?$/.test(url.pathname);
  return url.pathname === `/detail/${expect.ageId}` || url.pathname === `/detail/${expect.ageId}/`;
}

/** 按上限读取 HTML 文本 */
async function readLimited(response: UndiciResponse | Response): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new AgeError('parse', 'AGE 响应体过大。');
  }
  if (response.body === null || response.body === undefined) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_BODY_BYTES) throw new AgeError('parse', 'AGE 响应体过大。');
    return buffer.toString('utf8');
  }
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const value: Uint8Array = chunk.value;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new AgeError('parse', 'AGE 响应体过大。');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** 建一个页面客户端；默认用 undici + 自动代理 */
export function createAgeClient(fetchImpl: AgeFetchImpl = undiciFetch): AgePageClient {
  return {
    async fetchPage(url: string, options: AgeFetchOptions): Promise<string> {
      let current: URL;
      try {
        current = new URL(url);
      } catch {
        throw new AgeError('blocked', 'AGE 地址不合法。');
      }
      const timeout = AbortSignal.timeout(TIMEOUT_MS);
      const signal =
        options.signal === undefined ? timeout : AbortSignal.any([options.signal, timeout]);
      let response: UndiciResponse | undefined;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        if (
          !validRequestUrl(current, options.expect) ||
          (hop > 0 && !validRedirectUrl(current, options.expect))
        ) {
          throw new AgeError('blocked', 'AGE 目标地址不在允许范围。');
        }
        const proxy = new AutoProxyManager();
        try {
          const resolved = await proxy.getDispatcher(current.href);
          const init: UndiciRequestInit = {
            method: 'GET',
            headers: {
              'User-Agent': USER_AGENT,
              Accept: 'text/html,application/xhtml+xml',
              'Accept-Language': 'zh-CN,zh;q=0.9'
            },
            redirect: 'manual',
            credentials: 'omit',
            signal,
            ...(resolved.dispatcher === undefined ? {} : { dispatcher: resolved.dispatcher })
          };
          try {
            response = await fetchImpl(current.href, init);
          } catch (error) {
            if (timeout.aborted) throw new AgeError('timeout', '访问 AGE 超时。');
            if (options.signal?.aborted === true)
              throw new AgeError('timeout', '访问 AGE 已取消。');
            if (error instanceof AgeError) throw error;
            throw new AgeError('network', '无法连接 AGE。');
          }
        } finally {
          await proxy.close();
        }
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location');
          if (location === null || location === '')
            throw new AgeError('network', 'AGE 重定向缺少目标。');
          let next: URL;
          try {
            next = new URL(location, current);
          } catch {
            throw new AgeError('blocked', 'AGE 重定向地址不合法。');
          }
          if (!validRedirectUrl(next, options.expect)) {
            throw new AgeError('blocked', 'AGE 重定向到了不允许的地址。');
          }
          if (hop === MAX_REDIRECTS) {
            throw new AgeError('network', 'AGE 重定向次数过多。');
          }
          current = next;
          continue;
        }
        break;
      }
      if (response === undefined) throw new AgeError('network', 'AGE 请求未完成。');
      if ([401, 403, 429, 451, 503].includes(response.status)) {
        throw new AgeError('blocked', `AGE 拒绝访问（HTTP ${response.status}）。`);
      }
      if (!response.ok)
        throw new AgeError('network', `AGE 返回异常状态（HTTP ${response.status}）。`);
      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
      if (
        contentType !== '' &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml+xml')
      ) {
        throw new AgeError('parse', 'AGE 返回的不是 HTML 页面。');
      }
      const html = await readLimited(response);
      if (isVerificationHtml(html)) throw new AgeError('blocked', 'AGE 需要验证后才能访问。');
      return html;
    }
  };
}
