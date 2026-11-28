/** 启动参数类型：解析结果与 web 子命令开关。 */
import type { Args } from "@earendil-works/pi-coding-agent";
import type { ProxyOptions } from "../support/proxy.js";
import type { TraceOptions } from "../tracing/schema.js";

/** web 子命令的端口与自动开浏览器开关 */
export interface WebOptions {
  /** 监听端口；被占用时向后顺延 */
  port: number;
  /** 启动后是否用系统浏览器打开地址 */
  open: boolean;
}

/** 启动参数：本应用解析结果 + 透传给 Pi 的参数 */
export interface LauncherOptions {
  /** 已解析的 Pi 参数与子命令 */
  pi: Args;
  /** 隔离数据目录；登录、会话与轨迹都在其下 */
  dataDir: string;
  /** Bangumi 请求超时，毫秒 */
  timeoutMs: number;
  /** 代理策略；undefined 表示自动发现，null 为直连 */
  proxy?: ProxyOptions;
  /** web 子命令的端口与开关；undefined 表示不是 web 入口 */
  web?: WebOptions;
  /** 轨迹目录；undefined 表示关闭 */
  trace?: TraceOptions;
}
