/**
 * 桌面壳日志与就绪标记
 *
 * 职责：统一日志前缀，并定义「窗口已加载/加载失败」两个跨进程标记。
 * 边界：只做输出与文本常量，不判断进程状态。
 */
/** 日志前缀：dev.mjs 用它识别桌面壳的输出。 */
export const DESKTOP_LOG_PREFIX = '[desktop]';
/** 窗口加载成功/失败的标记文本；编排进程按它判断是否就绪。 */
export const DESKTOP_READY_MARK = '窗口已加载';
export const DESKTOP_FAILED_MARK = '加载失败';

/** 输出一行常规日志。 */
export function desktopLog(text) {
  console.log(`${DESKTOP_LOG_PREFIX} ${text}`);
}

/** 输出一行错误日志。 */
export function desktopError(text) {
  console.error(`${DESKTOP_LOG_PREFIX} ${text}`);
}
