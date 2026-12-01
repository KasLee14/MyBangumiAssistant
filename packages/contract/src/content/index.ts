// 由 tools/gen-content.mjs 生成，勿手改。
// 当前没有任何展示卡片：模型侧没有展示工具，查询结果由前端视图渲染。

export const CONTENT_SPECS = {} as const;

export type ContentKind = keyof typeof CONTENT_SPECS;
export const CONTENT_KINDS = Object.keys(CONTENT_SPECS) as ContentKind[];

/** 模型可见的展示工具路由表 */
export function contentGuidance(): string {
  return '';
}
