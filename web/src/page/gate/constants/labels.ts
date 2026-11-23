import type { GateStatus } from '../../../gate/engine';

/**
 * 状态 → 页面上的字。
 *
 * 抽成一份是因为「四宫格」和右侧用例清单都要写这个字：两处各写一遍，改了措辞就会一边一个样。
 * `undefined` 是「还没跑过」，**不要**写成「通过」——没跑过和跑过是两件事。
 */
export function statusLabel(status: GateStatus | undefined, runnable = true): string {
  if (!runnable) return '命令行';
  if (status === 'run') return '运行中';
  if (status === 'pass') return '通过';
  if (status === 'fail') return '失败';
  return '未运行';
}
