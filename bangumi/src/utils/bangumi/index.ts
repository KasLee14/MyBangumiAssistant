/**
 * Bangumi 数据域
 *
 * 位置：只读 Bangumi 查询的底层实现：客户端、代理、错误与字段投影。
 * 边界：不感知 Pi、Web、会话与工具面；工具声明在 src/tools。
 */
export { BangumiClient, BGM_V0_ORIGIN, BGM_P1_ORIGIN } from './client.js';
export { BangumiError, toErrorPayload } from './errors.js';
export type { BangumiErrorCode } from './errors.js';
export type { JsonRecord } from './formatters.js';
