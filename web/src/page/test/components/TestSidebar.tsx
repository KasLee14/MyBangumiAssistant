/**
 * 视觉测试台侧栏
 *
 * 职责：按场景分组列出用例，底部放「只跑未通过」与「跑全部」。
 * 边界：不取数、不执行；选中与执行回调由页面传入。
 */
import { type ReactNode } from 'react';

import { BranchMenu, type BranchSection } from '../../../components/branchMenu';
import type { VisualCaseView, VisualGroupView } from '../../../types/protocol';

/** 侧栏入参 */
export interface TestSidebarProps {
  /** 按场景分组的用例 */
  readonly groups: readonly VisualGroupView[];
  /** 菜单分组 */
  readonly sections: readonly BranchSection[];
  /** 当前选中的用例 id */
  readonly picked: string | null;
  /** 展开的分组 */
  readonly open: ReadonlySet<string>;
  /** 切换分组展开 */
  onToggle(value: string): void;
  /** 选中一条用例 */
  onPick(item: VisualCaseView): void;
  /** 是否正在执行 */
  readonly running: boolean;
  /** 未通过的用例数 */
  readonly stale: number;
  /** 跑全部 */
  onRunAll(): void;
  /** 只跑未通过 */
  onRunFailed(): void;
}

/** 视觉测试台侧栏 */
export function TestSidebar({
  groups,
  sections,
  picked,
  open,
  onToggle,
  onPick,
  running,
  stale,
  onRunAll,
  onRunFailed
}: TestSidebarProps): ReactNode {
  const cases = new Map(groups.flatMap(group => group.cases).map(item => [item.id, item]));
  return (
    <>
      <div className="testSideScroll">
        <BranchMenu
          sections={sections}
          active={picked ?? ''}
          open={open}
          onToggle={onToggle}
          onSelect={value => {
            const item = cases.get(value);
            if (item !== undefined) onPick(item);
          }}
        />
      </div>
      <div className="testSideFoot">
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
    </>
  );
}
