/**
 * 过程区类型
 *
 * 职责：定义过程项类型与过程组汇总。
 * 边界：不做汇总计算，计算在 process 工具。
 */
import type { ToolFamily } from './protocol';
import type { ProcessItem } from './turns';

/** 过程项类型：工具族或思考 */
export type ProcessKind = ToolFamily | 'reasoning';

/** 过程组汇总 */
export interface ProcessSummary {
  /** 过程项总数 */
  readonly total: number;
  /** 各族计数，按数量降序 */
  readonly counts: readonly (readonly [ProcessKind, number])[];
  /** 进行中的项 */
  readonly active: ProcessItem | null;
}
