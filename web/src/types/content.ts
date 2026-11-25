/**
 * 内容块类型
 *
 * 职责：从协议派生内容块的 kind 清单。
 * 边界：不含组件映射，映射在注册表。
 */
import type { ContentBlockView } from './protocol';

/** 内容块类型 */
export type ContentKind = ContentBlockView['type'];
