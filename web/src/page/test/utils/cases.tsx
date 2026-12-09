/**
 * 视觉用例派生
 *
 * 职责：把宿主用例按场景分组，算状态词与状态徽标。
 * 边界：只读用例与结果，不执行、不取数。
 */
import type { ReactNode } from 'react';

import type { BranchSection } from '../../../components/branchMenu';
import type {
  VisualCaseView,
  VisualGroupView,
  VisualRunView,
  VisualStatus
} from '../../../types/protocol';

/** 徽标文案与状态词 */
const BADGE: Readonly<Record<VisualStatus | 'idle', { mark: string; text: string }>> = {
  idle: { mark: '·', text: '未跑' },
  pass: { mark: '✓', text: '通过' },
  changed: { mark: '⚠', text: '有变化' },
  missing: { mark: '＋', text: '缺基线' },
  orphan: { mark: '−', text: '基线多余' },
  error: { mark: '✕', text: '执行失败' }
};

/** 种类中文名；自检组不带前缀 */
const KIND_LABEL: Readonly<Record<string, string>> = {
  subject_search: '作品搜索',
  subject_browse: '分类浏览',
  subject_relations: '关联作品',
  person_subjects: '参与作品'
};

/** 分组顺序 */
const GROUP_ORDER = ['正常', '边界与字段', '容器状态', '分组结构', '行为', '自检'] as const;

/** 默认展开的分组 */
export const DEFAULT_OPEN = new Set(['正常', '边界与字段', '自检']);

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

/** 行尾状态徽标 */
export function badgeOf(item: VisualCaseView, runs: readonly VisualRunView[]): ReactNode {
  const status = statusOf(item, runs);
  if (item.expect === 'mismatch') {
    const ok = status === 'changed';
    const idle = status === 'idle';
    return (
      <span className="testBadge" data-status={idle ? 'idle' : ok ? 'pass' : 'error'}>
        <span className="testBadgeMark">{idle ? '·' : ok ? '✓' : '✕'}</span>
        {idle ? '未跑' : ok ? '自检通过' : '自检失败'}
      </span>
    );
  }
  const badge = BADGE[status] ?? BADGE.idle;
  return (
    <span className="testBadge" data-status={status}>
      <span className="testBadgeMark">{badge.mark}</span>
      {badge.text}
    </span>
  );
}

/** 叶子文案：自检不带 kind 前缀 */
function leafLabel(item: VisualCaseView): string {
  if (item.group === '自检') return item.label;
  return `${KIND_LABEL[item.kind] ?? item.kind} · ${item.label}`;
}

/** 按场景类别分组 */
export function sectionsOf(
  groups: readonly VisualGroupView[],
  runs: readonly VisualRunView[]
): BranchSection[] {
  const buckets = new Map<string, VisualCaseView[]>();
  for (const group of groups) {
    for (const item of group.cases) {
      const key = item.group === '' ? '其他' : item.group;
      const list = buckets.get(key) ?? [];
      list.push(item);
      buckets.set(key, list);
    }
  }
  const ordered = [
    ...GROUP_ORDER.filter(key => buckets.has(key)),
    ...[...buckets.keys()].filter(key => !GROUP_ORDER.includes(key as (typeof GROUP_ORDER)[number]))
  ];
  return ordered.map(key => {
    const items = buckets.get(key) ?? [];
    return {
      value: key,
      label: `${key} · ${items.length}`,
      children: items.map(item => ({
        value: item.id,
        label: leafLabel(item),
        trailing: badgeOf(item, runs)
      }))
    };
  });
}
