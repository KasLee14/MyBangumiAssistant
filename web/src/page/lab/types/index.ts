/**
 * 实验室类型
 *
 * 职责：定义实验室条目与边界状态的形状。
 * 边界：只放类型；示例载荷在 constants。
 */
import type { QueryToolName, ToolResultKind } from '@bgm/contract';

/** 一个可预览的结果种类 */
export interface LabView {
  /** 结果种类 */
  readonly kind: ToolResultKind;
  /** 中文名 */
  readonly name: string;
  /** 左列分组 */
  readonly unit: string;
  /** 产生它的查询工具名 */
  readonly tool: QueryToolName;
  /** 示例载荷 */
  readonly sample: unknown;
}

/** 边界状态：正常、空结果、失败、未登记种类、未登记工具 */
export type LabCase = 'default' | 'empty' | 'error' | 'unknownKind' | 'unknownTool';
