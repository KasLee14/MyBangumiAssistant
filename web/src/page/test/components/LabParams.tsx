/**
 * 组件测试台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页编辑载荷，用例页跑并查看该组件的用例。
 * 边界：只读目录，不写文件；载荷与用例结果由页面持有。
 */
import { useState, type ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import { LAB_CASES } from '../constants/labViews';
import type { LabCase, LabView } from '../types/lab';
import { badgeOf } from '../utils/cases';
import { LabPayloadForm } from './lab/LabPayloadForm';
import { LabRawPayload } from './lab/LabRawPayload';

/** 右侧面板的两页 */
type PanelTab = 'params' | 'cases';

/** 右侧面板入参 */
export interface LabParamsProps {
  /** 当前条目 */
  readonly view: LabView;
  /** 当前载荷 */
  readonly payload: unknown;
  /** 边界状态 */
  readonly state: LabCase;
  /** 该组件的视觉用例 */
  readonly cases: readonly VisualCaseView[];
  /** 本次执行结果 */
  readonly runs: readonly VisualRunView[];
  /** 是否有用例在跑 */
  readonly busy: boolean;
  /** 载荷变化回调 */
  onPayload(next: unknown): void;
  /** 边界状态变化回调 */
  onState(next: LabCase): void;
  /** 重置为示例 */
  onReset(): void;
  /** 跑一条用例 */
  onRunCase(id: string): void;
  /** 跑该组件全部 */
  onRunAll(): void;
  /** 只跑未通过 */
  onRunFailed(): void;
  /** 跳到视觉实验室看三图 */
  onInspect(id: string): void;
  /** 主区预览切到该用例 */
  onPreview(item: VisualCaseView): void;
}

/** 组件测试台右侧面板 */
export function LabParams({
  view,
  payload,
  state,
  cases,
  runs,
  busy,
  onPayload,
  onState,
  onReset,
  onRunCase,
  onRunAll,
  onRunFailed,
  onInspect,
  onPreview
}: LabParamsProps): ReactNode {
  const [tab, setTab] = useState<PanelTab>('params');
  return (
    <aside className="testLabSide">
      <div className="testLabSideHead">
        <span className="testLabSideName">{view.name}</span>
        <span className="testLabSideKind">{view.kind}</span>
      </div>
      <div className="testLabTabs" role="tablist" aria-label="右侧面板">
        <button
          type="button"
          className="testLabTab"
          role="tab"
          aria-selected={tab === 'params'}
          data-on={tab === 'params' ? 'true' : 'false'}
          onClick={() => {
            setTab('params');
          }}
        >
          参数
        </button>
        <button
          type="button"
          className="testLabTab"
          role="tab"
          aria-selected={tab === 'cases'}
          data-on={tab === 'cases' ? 'true' : 'false'}
          onClick={() => {
            setTab('cases');
          }}
        >
          {`视觉用例 ${cases.length}`}
        </button>
      </div>
      {tab === 'params' ? (
        <div className="testLabSideBody">
          <label className="testLabCase">
            <span className="testLabCaseLabel">边界状态</span>
            <select
              className="labCaseSelect"
              value={state}
              onChange={event => {
                onState(event.target.value as LabCase);
              }}
            >
              {LAB_CASES.map(option => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <LabPayloadForm payload={payload} onChange={onPayload} />
          <LabRawPayload payload={payload} onChange={onPayload} onReset={onReset} />
          <button type="button" className="testLabReset" onClick={onReset}>
            重置示例
          </button>
        </div>
      ) : (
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
            <button
              type="button"
              className="testLabCaseAction"
              disabled={busy}
              onClick={onRunFailed}
            >
              只跑未通过
            </button>
          </div>
          {cases.length === 0 ? (
            <p className="testLabCaseEmpty">这个组件还没有视觉用例。</p>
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
                    <span className="testLabCaseTitle">{item.label}</span>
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
      )}
    </aside>
  );
}
