/** 代理线路与 fetch 传输：启动时定一次，运行中可随 Web 设置切换。 */
import { createPiTransport } from "../../agent/transport.js";
import {
  discoverProxy,
  ProxyController,
  type ProxyMode,
} from "../../support/proxy-controller.js";
import type { LauncherOptions } from "../types.js";

/**
 * 启动时定一次线路，之后可在 Web 终端里运行内切换（只影响本次运行）。
 *
 * 同时记住用的是哪种配置项，供设置弹窗回显（自动发现 / 直连 / 手动指定）。
 */
export async function openProxy(
  options: LauncherOptions,
): Promise<ProxyController> {
  const mode: ProxyMode =
    options.proxy === undefined
      ? "auto"
      : options.proxy === null
        ? "direct"
        : "manual";
  return new ProxyController(await discoverProxy(options.proxy), mode);
}

/**
 * 注入 fetch 并跟随代理变化。
 *
 * 换线路只更新 dispatcher：Pi 侧注入的 fetch 闭包指向同一个函数，无需重建运行时。
 */
export function openTransport(
  proxy: ProxyController,
): ReturnType<typeof createPiTransport> {
  const transport = createPiTransport(proxy.current);
  proxy.onChange((candidate) => transport.update(candidate));
  return transport;
}
