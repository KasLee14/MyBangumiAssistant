/**
 * 视觉测试台面板
 *
 * 职责：按场景类别分组列出用例，行尾带状态徽标，底部放批量动作。
 * 边界：不执行、不取数；状态与回调都由浮标传入。
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { BranchMenu, type BranchSection } from '../../../../components/branchMenu';
import type {
  VisualCaseView,
  VisualGroupView,
  VisualRunView,
  VisualStatus
} from '../../../../types/protocol';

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
const DEFAULT_OPEN = new Set(['正常', '边界与字段', '自检']);

/** 一条用例的状态：没跑过就是 idle */
function statusOf(item: VisualCaseView, runs: readonly VisualRunView[]): VisualStatus | 'idle' {
  const run = runs.find(candidate => candidate.caseId === item.id);
  return run === undefined ? 'idle' : run.status;
}

/** 行尾状态徽标 */
function badgeOf(item: VisualCaseView, runs: readonly VisualRunView[]): ReactNode {
  const status = statusOf(item, runs);
  if (item.expect === 'mismatch') {
    const ok = status === 'changed';
    const idle = status === 'idle';
    return (
      <span className="labVisualBadge" data-status={idle ? 'idle' : ok ? 'pass' : 'error'}>
        <span className="labVisualBadgeMark">{idle ? '·' : ok ? '✓' : '✕'}</span>
        {idle ? '未跑' : ok ? '自检通过' : '自检失败'}
      </span>
    );
  }
  const badge = BADGE[status] ?? BADGE.idle;
  return (
    <span className="labVisualBadge" data-status={status}>
      <span className="labVisualBadgeMark">{badge.mark}</span>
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
function sectionsOf(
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

/** 面板入参 */
export interface VisualPanelProps {
  /** 按组件分组的用例 */
  readonly groups: readonly VisualGroupView[];
  /** 本次执行结果 */
  readonly runs: readonly VisualRunView[];
  /** 是否正在执行 */
  readonly running: boolean;
  /** 视口内的横坐标 */
  readonly left: number;
  /** 视口内的纵坐标 */
  readonly top: number;
  /** 当前选中的用例 */
  readonly picked: string | null;
  /** 跑全部 */
  onRunAll(): void;
  /** 只跑未通过 */
  onRunFailed(): void;
  /** 选中一条用例 */
  onPick(item: VisualCaseView): void;
  /** 收起面板 */
  onClose(): void;
}

/** 视觉测试台面板 */
export function VisualPanel({
  groups,
  runs,
  running,
  left,
  top,
  picked,
  onRunAll,
  onRunFailed,
  onPick,
  onClose
}: VisualPanelProps): ReactNode {
  const total = groups.reduce((sum, group) => sum + group.cases.length, 0);
  const stale = groups
    .flatMap(group => group.cases)
    .filter(item => {
      const status = statusOf(item, runs);
      if (status === 'idle') return false;
      return item.expect === 'mismatch' ? status !== 'changed' : status !== 'pass';
    }).length;
  const sections = useMemo(() => sectionsOf(groups, runs), [groups, runs]);
  const sectionKeys = useMemo(
    () => [...new Set(groups.flatMap(group => group.cases.map(item => item.group)))],
    [groups]
  );
  const casesById = useMemo(
    () => new Map(groups.flatMap(group => group.cases).map(item => [item.id, item])),
    [groups]
  );
  const style = useMemo(() => ({ left, top }), [left, top]);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setOpen(new Set(sectionKeys.filter(key => DEFAULT_OPEN.has(key))));
  }, [sectionKeys]);

  const toggle = (value: string): void => {
    setOpen(current => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  return (
    <section
      className="dockPanel labVisualPanel"
      style={style}
      role="dialog"
      aria-label="视觉测试台"
    >
      <header className="dockPanelHead">
        <h2 className="dockPanelTitle">视觉测试台</h2>
        <span className="dockPanelSub">{running ? '正在执行' : `${total} 条用例`}</span>
        <button type="button" className="dockPanelClose" onClick={onClose} aria-label="收起测试台">
          ×
        </button>
      </header>
      <div className="dockPanelBody">
        <BranchMenu
          sections={sections}
          active={picked ?? ''}
          open={open}
          onToggle={toggle}
          onSelect={value => {
            const item = casesById.get(value);
            if (item !== undefined) onPick(item);
          }}
        />
      </div>
      <div className="labVisualFoot">
        <span className="labSpacer" />
        <button
          type="button"
          className="dockGhost"
          disabled={running || stale === 0}
          onClick={onRunFailed}
        >
          {`只跑未通过${stale === 0 ? '' : `（${stale}）`}`}
        </button>
        <button type="button" className="dockPrimary" disabled={running} onClick={onRunAll}>
          {running ? '执行中…' : '跑全部'}
        </button>
      </div>
    </section>
  );
}
