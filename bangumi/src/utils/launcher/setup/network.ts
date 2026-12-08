/** 代理自动发现与 fetch 传输：全进程共用一个 AutoProxyManager。 */
import { createPiTransport } from '../../agent/index.js';
import { AutoProxyManager } from '../../bangumi/proxy.js';

/**
 * 唯一的自动代理实例。
 *
 * 首次取用时创建，之后 Bangumi 客户端与 Pi 模型请求共用：两边各建一份会让代理判定
 * （环境变量 → Windows 系统代理 + ProxyOverride → 直连）分裂成两套行为。
 */
let manager: AutoProxyManager | undefined;

/** 取共用实例；`createBangumiExtension` 与 `openTransport` 都从这里拿。 */
export function proxyManager(): AutoProxyManager {
  manager ??= new AutoProxyManager();
  return manager;
}

/**
 * 注入 Pi 的 fetch：每次请求按目标 URL 向同一个 AutoProxyManager 取 dispatcher。
 *
 * 返回的 `close()` 负责关掉代理连接池，由宿主 `close()` 最后调用一次。
 */
export function openTransport(): ReturnType<typeof createPiTransport> {
  return createPiTransport(proxyManager());
}
