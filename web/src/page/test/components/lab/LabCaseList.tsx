/**
 * 视觉用例列表
 *
 * 职责：按场景分组列出用例，给批量与单条动作。
 * 边界：只读用例与结果，不发起请求。
 */
import type { CSSProperties, ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../../types/protocol';
import { dotStatusOf, groupedOf, statusOf, statusTextOf } from '../../utils/cases';

/** 跑一次的三角 */
function RunIcon(): ReactNode {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3.2 2.2 9 6l-5.8 3.8z" fill="currentColor" />
    </svg>
  );
}

/** 看三图的方框 */
function InspectIcon(): ReactNode {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <rect
        x="2.6"
        y="2.6"
        width="6.8"
        height="6.8"
        rx="1.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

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
  /** 跑全部用例；不传就不显示该按钮 */
  onRunAllCases?: (() => void) | undefined;
  /** 跑一条用例 */
  onRunCase(id: string): void;
  /** 跑全部用例 */
  onRunAll(): void;
  /** 只跑未通过 */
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
  onRunAllCases,
  onRunCase,
  onRunAll,
  onRunFailed,
  onInspect,
  onPreview
}: LabCaseListProps): ReactNode {
  const sections = groupedOf(cases);
  const states = cases.map(item => dotStatusOf(item, runs));
  const passed = states.filter(status => status === 'pass').length;
  const idle = states.filter(status => status === 'idle').length;
  const failed = cases.length - passed - idle;
  const percent = cases.length === 0 ? 0 : Math.round((passed / cases.length) * 100);
  return (
    <>
      <div className="testLabSideBody">
        {cases.length === 0 ? null : (
          <div className="testCaseOverview">
            <span className="testCaseStat" data-tone="pass">
              <i aria-hidden="true" />
              通过 <b>{passed}</b>
            </span>
            <span className="testCaseStat" data-tone="fail">
              <i aria-hidden="true" />
              失败 <b>{failed}</b>
            </span>
            <span className="testCaseStat" data-tone="idle">
              <i aria-hidden="true" />
              待跑 <b>{idle}</b>
            </span>
            <span
              className="testCaseBar"
              style={{ '--test-progress': `${percent}%` } as CSSProperties}
            >
              <i />
            </span>
          </div>
        )}
        {cases.length === 0 ? (
          <p className="testLabCaseEmpty">{emptyText}</p>
        ) : (
          sections.map(section => (
            <section className="testCaseGroup" key={section.group}>
              <div className="testCaseGroupHead">
                <span>{section.group}</span>
                <span>{`${section.items.length} 条`}</span>
              </div>
              <ul className="testCaseRows">
                {section.items.map(item => (
                  <li className="testCaseRow" key={item.id}>
                    <button
                      type="button"
                      className="testCaseMain"
                      onClick={() => {
                        onPreview(item);
                      }}
                    >
                      <span
                        className="testCaseDot"
                        data-status={dotStatusOf(item, runs)}
                        title={statusTextOf(item, statusOf(item, runs))}
                      />
                      <span className="testCaseTitle">
                        {showKind ? `${item.kind} · ${item.label}` : item.label}
                      </span>
                    </button>
                    <span className="testCaseActs">
                      <button
                        type="button"
                        className="testCaseIcon"
                        disabled={busy}
                        title="跑"
                        onClick={() => {
                          onRunCase(item.id);
                        }}
                      >
                        <RunIcon />
                      </button>
                      <button
                        type="button"
                        className="testCaseIcon"
                        title="对比"
                        onClick={() => {
                          onInspect(item.id);
                        }}
                      >
                        <InspectIcon />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <div className="testCaseDock">
        {onRunAllCases === undefined ? null : (
          <button
            type="button"
            className="testCaseDockPrimary"
            disabled={busy}
            onClick={onRunAllCases}
            title="跨种类、跨模板跑全部用例"
          >
            {allStale === undefined || allStale === 0 ? '跑全部用例' : `跑全部用例（${allStale}）`}
          </button>
        )}
        <button
          type="button"
          className="testCaseDockAction"
          disabled={busy || cases.length === 0}
          onClick={onRunAll}
        >
          跑全部
        </button>
        <button type="button" className="testCaseDockAction" disabled={busy} onClick={onRunFailed}>
          只跑未通过
        </button>
      </div>
    </>
  );
}
