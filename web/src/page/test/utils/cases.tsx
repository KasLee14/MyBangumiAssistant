/**
 * 视觉用例派生
 *
 * 职责：算状态词、圆点用色、分组与未通过数量。
 * 边界：只读用例与结果，不执行、不取数。
 */
import type {
  VisualCaseView,
  VisualGroupView,
  VisualRunView,
  VisualStatus
} from '../../../types/protocol';

/** 状态文案 */
export const STATUS_TEXT: Readonly<Record<VisualStatus | 'idle', string>> = {
  idle: '未跑',
  pass: '通过',
  changed: '有变化',
  missing: '缺基线',
  orphan: '基线多余',
  error: '执行失败'
};

/** 分组顺序 */
const GROUP_ORDER = [
  '正常',
  '边界与字段',
  '容器状态',
  '分组结构',
  '行为',
  '模板形态',
  '自检'
] as const;

/** 一条用例的状态：没跑过就是 idle */
export function statusOf(
  item: VisualCaseView,
  runs: readonly VisualRunView[]
): VisualStatus | 'idle' {
  const run = runs.find(candidate => candidate.caseId === item.id);
  return run === undefined ? 'idle' : run.status;
}

/** 一条用例是否没达标 */
export function isBad(item: VisualCaseView, runs: readonly VisualRunView[]): boolean {
  const status = statusOf(item, runs);
  if (status === 'idle') return false;
  return item.expect === 'mismatch' ? status !== 'changed' : status !== 'pass';
}

/** 未通过数量 */
export function staleCount(
  groups: readonly VisualGroupView[],
  runs: readonly VisualRunView[]
): number {
  return groups.flatMap(group => group.cases).filter(item => isBad(item, runs)).length;
}

/** 状态文案；自检用例按「自检通过 / 自检失败」说 */
export function statusTextOf(item: VisualCaseView, status: VisualStatus | 'idle'): string {
  if (item.expect === 'mismatch' && status !== 'idle') {
    return status === 'changed' ? '自检通过' : '自检失败';
  }
  return STATUS_TEXT[status] ?? STATUS_TEXT.idle;
}

/** 圆点用色：自检用例反向判定 */
export function dotStatusOf(
  item: VisualCaseView,
  runs: readonly VisualRunView[]
): VisualStatus | 'idle' {
  return toneOfStatus(item, statusOf(item, runs));
}

/** 状态色：自检用例通过时按通过算 */
export function toneOfStatus(
  item: VisualCaseView,
  status: VisualStatus | 'idle'
): VisualStatus | 'idle' {
  if (item.expect !== 'mismatch' || status === 'idle') return status;
  return status === 'changed' ? 'pass' : 'error';
}

/** 按场景分组，空组不出现 */
export function groupedOf(
  cases: readonly VisualCaseView[],
  groupOf?: (item: VisualCaseView) => string | undefined,
  order?: readonly string[]
): { group: string; items: VisualCaseView[] }[] {
  const buckets = new Map<string, VisualCaseView[]>();
  for (const item of cases) {
    const prefix =
      item.group === '模板形态' && item.label.includes('：') ? item.label.split('：')[0] : null;
    const key = groupOf?.(item) ?? prefix ?? (item.group === '' ? '其他' : item.group);
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }
  const ordered =
    order === undefined
      ? cases.every(item => item.group === '模板形态')
        ? [...buckets.keys()]
        : [
            ...GROUP_ORDER.filter(key => buckets.has(key)),
            ...[...buckets.keys()].filter(
              key => !GROUP_ORDER.includes(key as (typeof GROUP_ORDER)[number])
            )
          ]
      : [
          ...(buckets.has('基准') ? ['基准'] : []),
          ...order.filter(key => buckets.has(key)),
          ...[...buckets.keys()].filter(key => key !== '基准' && !order.includes(key))
        ];
  return ordered.map(group => ({ group, items: buckets.get(group) ?? [] }));
}
