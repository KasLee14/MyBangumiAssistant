/**
 * 运行时入口
 *
 * 位置：agent 域里「一次会话运行时」的公共导出面。
 * 边界：只做再导出；装配顺序在 host.ts。
 */
export { createBangumiRuntime } from './host.js';
export type { BangumiRuntimeOptions } from './types.js';
export { withProviderFetch } from './provider.js';
export { createPiTransport } from './transport.js';
