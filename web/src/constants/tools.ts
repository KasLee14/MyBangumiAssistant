/**
 * 工具状态视觉表
 *
 * 职责：给出六种工具状态的记号与文案。
 * 边界：不含判定逻辑，判定在 toolViews。
 */
import type { ToolState } from '../types/protocol';

/** 状态视觉表 */
export const TOOL_STATE: Readonly<Record<ToolState, { mark: string; label: string }>> = {
  running: { mark: '·', label: '进行中' },
  waiting: { mark: '…', label: '额度等待' },
  ok: { mark: '✓', label: '完成' },
  partial: { mark: '!', label: '未全部完成' },
  unknown: { mark: '?', label: '结果待核实' },
  error: { mark: '×', label: '失败' },
};
