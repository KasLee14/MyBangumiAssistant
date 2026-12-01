/**
 * 工具展开体判定
 *
 * 职责：判定工具行是否还有可展开的结构化内容。
 * 边界：不含视觉表，记号与文案在常量里。
 */
import type { ToolItemView } from '../types/protocol';

/** 判断是否有可展开内容 */
export function toolExpandable(item: ToolItemView): boolean {
  if (item.subCalls !== undefined && item.subCalls.length > 0) return true;
  return item.result !== undefined && item.result.blocks.length > 0;
}
