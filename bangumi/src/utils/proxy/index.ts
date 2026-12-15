/**
 * 代理策略入口
 *
 * 职责：环境变量、系统代理与直连的判定，按目标 URL 取 dispatcher。
 * 边界：不感知 Bangumi、qBittorrent 与浏览器；实例由 launcher 注入。
 */
export { AutoProxyManager } from './proxy.js';
export type { ProxyPolicy, ProxyResolution } from './proxy.js';
