/**
 * 实验室数据形状
 *
 * 职责：定义字段元数据、卡片与草稿三组类型。
 * 边界：不做类型转换，转换在 labDraft。
 */
import type { ContentKind } from './content';

/** 字段控件形态 */
export type LabFieldKind = 'text' | 'textarea' | 'number' | 'select' | 'json' | 'list';

/** 载荷根形态 */
export type LabRoot = 'object' | 'array';

/** 字段元数据 */
export interface LabField {
  /** 载荷键名与控件标识 */
  readonly key: string;
  /** 控件形态 */
  readonly kind: LabFieldKind;
  /** 协议必填标记 */
  readonly required: boolean;
  /** 可缺省标记 */
  readonly optional: boolean;
  /** 例值与重置值 */
  readonly value: string;
  /** 控件旁的提示 */
  readonly hint?: string;
  /** 候选值列表 */
  readonly options?: readonly string[];
  /** 列表元素字段 */
  readonly itemFields?: readonly LabField[];
}

/** 一张卡片的元数据 */
export interface LabCard {
  /** 内容块类型 */
  readonly kind: ContentKind;
  /** kind 的中文名 */
  readonly name: string;
  /** 载荷根形态 */
  readonly root: LabRoot;
  /** 渲染组件文件名 */
  readonly componentFile: string;
  /** 一句话说明 */
  readonly summary?: string;
  /** 字段元数据列表 */
  readonly fields: readonly LabField[];
}

/** 字段草稿状态 */
export interface LabDraft {
  /** 键到控件文本 */
  readonly values: Readonly<Record<string, string>>;
  /** 键到缺省勾选 */
  readonly omitted: Readonly<Record<string, boolean>>;
}
