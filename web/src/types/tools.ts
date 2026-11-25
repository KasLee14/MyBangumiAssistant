/**
 * 工具行形态
 *
 * 职责：定义工具结果展开体的三种形态。
 * 边界：不含判定逻辑，判定在 toolViews。
 */

/** 展开体形态 */
export type ToolBodyKind = 'blocks' | 'text' | 'empty';
