/**
 * Bangumi 数据域
 *
 * 位置：只读 Bangumi 查询的唯一实现（客户端、格式化、handler 与 6 个工具声明）。
 * 边界：不感知 Pi、Web 与会话；宿主只通过 BANGUMI_TOOLS 取工具。
 */
export { BangumiClient, BGM_V0_ORIGIN, BGM_P1_ORIGIN } from './client.js';
export { BangumiError, toErrorPayload } from './errors.js';
export type { BangumiErrorCode } from './errors.js';
export { BANGUMI_TOOLS, BANGUMI_INSTRUCTIONS } from './tools.js';
export type { BangumiTool } from './tools.js';
export type { JsonRecord } from './formatters.js';
