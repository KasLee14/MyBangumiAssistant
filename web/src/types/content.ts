/**
 * 内容块类型
 *
 * 职责：从协议派生 kind 清单，并定义卡片展示元数据。
 * 边界：不含组件映射，映射在注册表。
 */
import type { ContentBlockView } from './protocol';

/** 内容块类型 */
export type ContentKind = ContentBlockView['type'];

/** 内容卡片展示元数据 */
export interface ContentMeta {
  /** 卡片中文名 */
  readonly title: string;
  /** 工具描述首句场景 */
  readonly usage: string;
  /** 模型侧工具名 */
  readonly toolName: string;
  /** 载荷根形态 */
  readonly root: 'object' | 'array';
}
