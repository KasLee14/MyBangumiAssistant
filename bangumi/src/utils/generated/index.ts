/**
 * 生成契约入口
 *
 * 职责：再导出 content 契约，供 utils 与工具面引用。
 * 边界：生成物在 content/ 下，不手改；生成器在 tools/gen-content.mjs。
 */
export * from './content/index.js';
