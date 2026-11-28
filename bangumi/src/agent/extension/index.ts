/**
 * 扩展装配入口
 *
 * 位置：agent 域里「一次 Pi 扩展」的公共导出面。
 * 边界：只做再导出；装配顺序在 factory.ts，能力契约在 config.ts。
 */
export { createBangumiExtension } from './factory.js';
export type { BangumiExtensionConfig } from './config.js';
export {
  extensionComponentCatalog,
  extensionReplyAssembler,
  extensionRequestModelSetter,
  extensionResourceResolver,
} from './accessors.js';
