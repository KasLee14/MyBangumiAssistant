/**
 * 视觉用例列表
 *
 * 职责：按场景分组列出用例，给批量与单条动作。
 * 边界：只读用例与结果，不发起请求。
 */
import { useState, type ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../../types/protocol';
import { dotStatusOf, groupedOf, statusOf, statusTextOf } from '../../utils/cases';
import { FoldSection } from './FoldSection';
import { LabIcon } from './LabIcon';

/** 定义结果筛选项 */
const FILTERS = ['全部', '通过', '失败', '待跑'] as const;

/** 用例列表入参 */
export interface LabCaseListProps {
  /** 用例 */
  readonly cases: readonly VisualCaseView[];
  /** 本次执行结果 */
  readonly runs: readonly VisualRunView[];
  /** 是否有用例在跑 */
  readonly busy: boolean;
  /** 空列表文案 */
  readonly emptyText: string;
  /** 标题是否带结果种类 */
  readonly showKind?: boolean | undefined;
  /** 全部用例里未通过的条数 */
  readonly allStale?: number | undefined;
  /** 用例 id 到分组键；不传就按场景名分 */
  readonly groupOf?: ((item: VisualCaseView) => string | undefined) | undefined;
  /** 分组顺序；不传按宿主场景顺序 */
  readonly order?: readonly string[] | undefined;
  /** 跑全部用例；不传就不显示该按钮 */
  onRunAllCases?: (() => void) | undefined;
  /** 跑一条用例 */
  onRunCase(id: string): void;
  /** 跑全部用例 */
  onRunAll(): void;
  /** 仅跑未通过 */
  onRunFailed(): void;
  /** 打开用例弹窗看三图 */
  onInspect(id: string): void;
  /** 主区预览切到该用例 */
  onPreview(item: VisualCaseView): void;
}

/** 视觉用例列表 */
export function LabCaseList({
  cases,
  runs,
  busy,
  emptyText,
  showKind = false,
  allStale,
  groupOf,
  order,
  onRunAllCases,
  onRunCase,
  onRunAll,
  onRunFailed,
  onInspect,
  onPreview
}: LabCaseListProps): ReactNode {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('全部');
  const [selected, select] = useState<string | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const states = cases.map(item => dotStatusOf(item, runs));
  const tones = states.map(status =>
    status === 'pass' ? '通过' : status === 'idle' ? '待跑' : '失败'
  );
  const visible = cases.filter((_, i) => filter === '全部' || tones[i] === filter);
  const sections = groupedOf(visible, groupOf, order);
  return (
    <>
      <div className="testLabSideBody">
        {cases.length > 0 ? (
          <div className="testCaseOverview">
            <strong>用例概览</strong>
            <div className="testCaseBar" aria-hidden="true">
              {cases.map((item, i) => (
                <i key={item.id} data-status={states[i]} title={item.label} />
              ))}
            </div>
            <div className="testCaseFilters">
              {FILTERS.map(key => (
                <button
                  type="button"
                  key={key}
                  className="paramBtn"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {key} {key === '全部' ? cases.length : tones.filter(tone => tone === key).length}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {cases.length > 0 && visible.length === 0 ? (
          <p className="testLabCaseEmpty">没有符合条件的用例</p>
        ) : null}
        {cases.length === 0 ? (
          <p className="testLabCaseEmpty">{emptyText}</p>
        ) : (
          sections.map(section => (
            <section className="testCaseGroup" key={section.group}>
              <FoldSection
                title={section.group}
                actions={<span className="foldMeta">{`${section.items.length} 条`}</span>}
                open={opened.has(section.group)}
                onToggle={() => {
                  setOpened(previous => {
                    const next = new Set(previous);
                    if (next.has(section.group)) next.delete(section.group);
                    else next.add(section.group);
                    return next;
                  });
                }}
              >
                <ul className="testCaseRows">
                  {section.items.map(item => (
                    <li className="testCaseRow" data-selected={selected === item.id} key={item.id}>
                      <button
                        type="button"
                        className="testCaseMain"
                        onClick={() => {
                          select(item.id);
                          onPreview(item);
                        }}
                      >
                        <span
                          className="testCaseDot"
                          data-status={dotStatusOf(item, runs)}
                          title={statusTextOf(item, statusOf(item, runs))}
                        />
                        <span className="testCaseTitle">
                          {showKind
                            ? `${item.kind} · ${item.label}`
                            : item.label.startsWith(section.group + '：')
                              ? item.label.slice(section.group.length + 1)
                              : item.label}
                        </span>
                      </button>
                      <span className="testCaseActs">
                        <button
                          type="button"
                          className="testCaseIcon"
                          disabled={busy}
                          title="运行此用例"
                          onClick={() => {
                            onRunCase(item.id);
                          }}
                        >
                          <LabIcon name="play" />
                        </button>
                        <button
                          type="button"
                          className="testCaseIcon"
                          title="对比"
                          onClick={() => {
                            onInspect(item.id);
                          }}
                        >
                          <LabIcon name="eye" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </FoldSection>
            </section>
          ))
        )}
      </div>
      <div className="testCaseDock">
        {onRunAllCases === undefined ? null : (
          <button
            type="button"
            className="testCaseDockAction"
            disabled={busy}
            onClick={onRunAllCases}
            title="跨种类、跨模板跑全部视觉用例"
          >
            {allStale === undefined || allStale === 0 ? '跑全部用例' : `跑全部用例（${allStale}）`}
          </button>
        )}
        <button
          type="button"
          className="testCaseDockPrimary"
          disabled={busy || cases.length === 0}
          onClick={onRunAll}
        >
          <LabIcon name="play" />
          运行本组
        </button>
        <button
          type="button"
          className="testCaseDockAction"
          disabled={busy || !tones.includes('失败')}
          onClick={onRunFailed}
        >
          仅跑未通过
        </button>
      </div>
    </>
  );
}
