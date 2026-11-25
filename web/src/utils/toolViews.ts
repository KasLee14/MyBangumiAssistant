/**
 * 工具展开体判定
 *
 * 职责：判定工具行的展开体类型与是否可展开。
 * 边界：不含视觉表，记号与文案在常量里。
 */
import type { ToolItemView } from '../types/protocol';
import type { ToolBodyKind } from '../types/tools';

/** 判定展开体类型 */
export function toolBodyKind(item: ToolItemView): ToolBodyKind {
  const result = item.result;
  if (result === undefined) return 'empty';
  if (result.blocks.length > 0) return 'blocks';
  if (result.text !== undefined && result.text.trim().length > 0) return 'text';
  return 'empty';
}

/** 判断是否有可展开内容 */
export function toolExpandable(item: ToolItemView): boolean {
  if (item.subCalls !== undefined && item.subCalls.length > 0) return true;
  if (item.argsText !== undefined && item.argsText.trim().length > 0) return true;
  return toolBodyKind(item) !== 'empty';
}
