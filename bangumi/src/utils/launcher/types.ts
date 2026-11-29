/** 启动参数类型：解析结果与 web 子命令开关。 */
import type { Args } from "@earendil-works/pi-coding-agent";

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
  /** 隔离数据目录；会话与模型配置都在其下 */
  dataDir: string;
  /** Bangumi 请求超时，毫秒 */
  timeoutMs: number;
  /** web 子命令的端口与开关；undefined 表示不是 web 入口 */
  web?: WebOptions;
}
