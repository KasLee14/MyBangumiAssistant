/**
 * 工具结果视图入口
 *
 * 职责：向会话正文、实验室与工具页交付视图容器、数据池与预览。
 * 边界：只导出公共面；模板、零件与路由表留在内部。
 */
export { ToolResultView } from './ToolResultView';
export { buildPool, toolNameForKind } from './pool';
export type { ViewPool } from './pool';
export { previewViewOf, PreviewStage, PREVIEW_VIEWS, toolFamilyOf } from './preview';
export type { PreviewView } from './preview';
export { TEMPLATE_PREVIEWS, TemplateStage } from './preview/templates';
export type { TemplateId, TemplatePreview } from './preview/templates';
export { TEMPLATE_CASES } from './preview/template-cases';
export type { TemplateCase } from './preview/template-cases';
export { splitShowLine } from './show/parse';
export type { ShowBlock } from './show/parse';
export { maskPendingShow, showHintLabel } from './show/pending';
export type { ShowHint } from './show/pending';
export { entityNamesOf, isMissing, resolveShow } from './show/resolve';
export type { ShowData } from './show/resolve';
export { pruneRepeatedLines } from './show/consume';
