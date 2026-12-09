/**
 * 视觉用例列表
 *
 * 职责：列出用例，提供跑单条、跑全部、只跑未通过与对比入口。
 * 边界：只读用例与结果，不发起请求。
 */
import type { ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../../types/protocol';
import { badgeOf } from '../../utils/cases';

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
  /** 跑一条用例 */
  onRunCase(id: string): void;
  /** 跑全部用例 */
  onRunAll(): void;
  /** 只跑未通过 */
  onRunFailed(): void;
  /** 跳到视觉实验室看三图 */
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
  onRunCase,
  onRunAll,
  onRunFailed,
  onInspect,
  onPreview
}: LabCaseListProps): ReactNode {
  return (
    <div className="testLabSideBody">
      <div className="testLabCaseActions">
        <button
          type="button"
          className="testLabCaseAction"
          disabled={busy || cases.length === 0}
          onClick={onRunAll}
        >
          跑全部
        </button>
        <button type="button" className="testLabCaseAction" disabled={busy} onClick={onRunFailed}>
          只跑未通过
        </button>
      </div>
      {cases.length === 0 ? (
        <p className="testLabCaseEmpty">{emptyText}</p>
      ) : (
        <ul className="testLabCaseList">
          {cases.map(item => (
            <li className="testLabCaseRow" key={item.id}>
              <button
                type="button"
                className="testLabCaseMain"
                onClick={() => {
                  onPreview(item);
                }}
              >
                <span className="testLabCaseTitle">
                  {showKind ? `${item.kind} · ${item.label}` : item.label}
                </span>
                {badgeOf(item, runs)}
              </button>
              <button
                type="button"
                className="testLabCaseRun"
                disabled={busy}
                onClick={() => {
                  onRunCase(item.id);
                }}
              >
                跑
              </button>
              <button
                type="button"
                className="testLabCaseRun"
                onClick={() => {
                  onInspect(item.id);
                }}
              >
                对比
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
