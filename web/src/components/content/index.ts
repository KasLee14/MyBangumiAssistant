/**
 * 内容渲染入口
 *
 * 职责：向正文与视图交付块渲染、Markdown、错误边界与载荷读取原语。
 * 边界：只导出公共面；读取细节留在各文件。
 */
export { ContentBlock } from './ContentBlock';
export { ContentErrorBoundary } from './ContentErrorBoundary';
export { MessageBlocks } from './MessageBlocks';
export { Markdown } from './markdown';
export { readImage } from './payload';
export type { Reading } from './payload';
