/**
 * 过程组汇总与文案
 *
 * 职责：统计过程项并生成状态行文案。
 * 边界：不做渲染，渲染在过程区组件。
 */
import type { ProcessKind, ProcessSummary } from '../types/process';
import type { TranscriptItemView } from '../types/protocol';
import type { ProcessItem } from '../types/turns';

/** 过程项的族 */
export function processKind(item: ProcessItem): ProcessKind {
  return item.kind === 'reasoning' ? 'reasoning' : item.family;
}

/** 是否正在进行 */
export function isProcessRunning(item: ProcessItem): boolean {
  return item.state === 'running' || item.state === 'waiting';
}

/** 汇总过程组：总数、各族计数与活跃项 */
export function summarizeProcess(items: readonly ProcessItem[]): ProcessSummary {
  const counts = new Map<ProcessKind, number>();
  let active: ProcessItem | null = null;
  for (const item of items) {
    const kind = processKind(item);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if (active === null && isProcessRunning(item)) active = item;
  }
  const sorted = [...counts.entries()].sort((left, right) => right[1] - left[1]);
  return { total: items.length, counts: sorted, active };
}

/** 进行中的活动词 */
const RUNNING: Readonly<Record<ProcessKind, string>> = {
  calendar: '正在读取放送日历',
  search: '正在搜索',
  candidate: '正在筛选候选作品',
  detail: '正在读取资料',
  image: '正在获取图片',
  list: '正在读取列表',
  single: '正在查询',
  write: '正在修改收藏',
  batch: '正在执行修改计划',
  tools: '正在调用工具',
  reasoning: '正在思考',
};

/** 结束后的活动词 */
const DONE: Readonly<Record<ProcessKind, string>> = {
  calendar: '读取放送日历',
  search: '搜索作品',
  candidate: '筛选候选作品',
  detail: '读取资料',
  image: '获取图片',
  list: '读取列表',
  single: '查询状态',
  write: '修改收藏',
  batch: '执行修改计划',
  tools: '调用工具',
  reasoning: '思考',
};

/** 取首行并截断 */
export function firstLine(text: string, limit = 80): string {
  for (const raw of text.split('\n')) {
    const line = raw.replaceAll('**', '').replace(/\s+/gu, ' ').trim();
    if (line) return line.length > limit ? `${line.slice(0, limit)}…` : line;
  }
  return '';
}

/** 活跃项的细节 */
export function processDetail(item: ProcessItem): string {
  return item.kind === 'tool' ? item.summary : firstLine(item.text, 60);
}

/** 活跃态标题 */
export function liveProcessTitle(summary: ProcessSummary): string {
  const active = summary.active;
  if (active === null) return settledProcessTitle(summary);
  const head = RUNNING[processKind(active)];
  const detail = processDetail(active);
  return detail ? `${head} · ${detail}` : head;
}

/** 运行中头行标题：活跃工具优先，其次思考 */
export function liveHeadTitle(summary: ProcessSummary, thinking: string, fallback: string): string {
  if (summary.active !== null) return liveProcessTitle(summary);
  const line = firstLine(thinking, 40);
  if (line) return `正在思考 · ${line}`;
  return firstLine(fallback, 40) || '正在处理';
}

/** 结束态标题，最多两族 */
export function settledProcessTitle(summary: ProcessSummary): string {
  if (summary.counts.length === 0) return '处理过程';
  const parts = summary.counts.slice(0, 2).map(([kind, count]) => count > 1 ? `${DONE[kind]} ${count} 项` : DONE[kind]);
  const rest = summary.counts.length - parts.length;
  return rest > 0 ? `${parts.join('、')} 等` : parts.join('、');
}

/** 格式化耗时，只显示整单位 */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 60) return rest === 0 ? `${minutes} 分` : `${minutes} 分 ${rest} 秒`;
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  return restMinutes === 0 ? `${hours} 小时` : `${hours} 小时 ${restMinutes} 分`;
}

/** 整轮过程的展开状态键 */
export function turnProcessKey(turn: number): string {
  return String(turn);
}

/** 单个过程行的展开状态键 */
export function processRowKey(turn: number, id: number): string {
  return `${turn}:${id}`;
}

/** 全对话最后一个带结果的工具行键 */
export function lastResultRowKey(items: readonly TranscriptItemView[]): string | null {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index];
    if (item === undefined || item.kind !== 'tool') continue;
    if (item.result === undefined || item.result.data === undefined) continue;
    return processRowKey(item.turn, item.id);
  }
  return null;
}
