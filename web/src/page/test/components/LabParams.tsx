/**
 * 组件工作台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页编辑载荷，用例页跑并查看该组件的用例。
 * 边界：只读目录，不写文件；载荷与用例结果由页面持有。
 */
import { useState, type ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import { LAB_CASES } from '../constants/labViews';
import type { LabCase } from '../types/lab';
import { LabCaseList } from './lab/LabCaseList';
import { LabPanelTabs, type LabPanelTab } from './lab/LabPanelTabs';
import { LabPayloadForm } from './lab/LabPayloadForm';
import { LabRawPayload } from './lab/LabRawPayload';

/** 右侧面板入参 */
export interface LabParamsProps {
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
  /** 收起面板 */
  onCollapse(): void;
}

/** 组件工作台右侧面板 */
export function LabParams({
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
  onPreview,
  onCollapse
}: LabParamsProps): ReactNode {
  const [tab, setTab] = useState<LabPanelTab>('params');
  return (
    <aside className="testLabSide">
      <LabPanelTabs
        active={tab}
        caseCount={cases.length}
        onChange={setTab}
        onCollapse={onCollapse}
      />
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
        <LabCaseList
          cases={cases}
          runs={runs}
          busy={busy}
          emptyText="这个组件还没有视觉用例。"
          onRunCase={onRunCase}
          onRunAll={onRunAll}
          onRunFailed={onRunFailed}
          onInspect={onInspect}
          onPreview={onPreview}
        />
      )}
    </aside>
  );
}
