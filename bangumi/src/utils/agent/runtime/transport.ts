/**
 * Pi 模型请求的 HTTP 传输
 *
 * 职责：把自动代理实例适配成 Pi 需要的 fetch：按目标 URL 取对应 dispatcher。
 * 边界：不解析协议、不改进程环境；代理策略与 dispatcher 缓存都在 utils/proxy/proxy.ts。
 */
import type { FetchFunction } from '@earendil-works/pi-ai';
import { fetch } from 'undici';

import type { AutoProxyManager } from '../../proxy/index.js';

/** 与数据域共用同一个自动代理实例，避免两套代理行为分裂。 */
export function createPiTransport(proxyManager: AutoProxyManager): {
  fetch: FetchFunction;
  /** 释放代理连接池；运行时退出时调用一次。 */
  close: () => Promise<void>;
} {
  const proxyFetch: FetchFunction = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const { dispatcher } = await proxyManager.getDispatcher(url);
    return (await fetch(
      input as unknown as Parameters<typeof fetch>[0],
      {
        ...init,
        ...(dispatcher === undefined ? {} : { dispatcher })
      } as Parameters<typeof fetch>[1]
    )) as unknown as Response;
  };
  return { fetch: proxyFetch, close: () => proxyManager.close() };
}
