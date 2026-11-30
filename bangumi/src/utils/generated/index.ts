/**
 * 生成契约入口
 *
 * 职责：再导出跨端契约包里的 content 生成物，供 utils 与工具面引用。
 * 边界：生成物在 `packages/contract/src/content/`，不手改；生成器是 `tools/gen-content.mjs`。
 */
export * from '@bgm/contract/content';
