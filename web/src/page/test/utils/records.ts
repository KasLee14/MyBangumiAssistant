/**
 * 测试记录派生
 *
 * 职责：把记录里的时间、耗时与用例状态转成列表要显示的文案。
 * 边界：只读记录，不改也不取数。
 */
import type { VisualRecordCaseView } from '../../../types/protocol';
import { STATUS_TEXT } from './cases';

/** 一条用例在记录里的状态文案：自检失败不能只说「通过」 */
export function stateTextOf(item: VisualRecordCaseView): string {
  if (item.passed) return '通过';
  if (item.run.status === 'pass') return '自检失败';
  return STATUS_TEXT[item.run.status] ?? item.run.status;
}

/** 记录时间：月-日 时:分 */
export function stampOf(at: string): string {
  const date = new Date(at);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  return `${month}-${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 耗时文案：不足一分钟只说秒 */
export function durationText(ms: number): string {
  const total = Math.round(ms / 1000);
  if (total < 60) return `${total} 秒`;
  return `${Math.floor(total / 60)} 分 ${total % 60} 秒`;
}
