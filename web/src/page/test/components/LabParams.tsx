/**
 * 组件工作台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页按结果接口生成载荷，用例页跑并查看该组件的用例。
 * 边界：只读目录，不写文件；载荷与用例结果由页面持有。
 */
import { useState, type ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import { LAB_CASES } from '../constants/labViews';
import type { LabCase } from '../types/lab';
import type { ParamSchema } from '../types/paramSchema';
import { LabCaseList } from './lab/LabCaseList';
import { LabPanelTabs, type LabPanelTab } from './lab/LabPanelTabs';
import { SchemaForm } from './lab/SchemaForm';

/** 右侧面板入参 */
export interface LabParamsProps {
  /** 结果接口 schema */
  readonly schema: ParamSchema;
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
  /** 跑全部用例（跨种类、跨模板） */
  onRunAllCases(): void;
  /** 全部用例里未通过的条数 */
  readonly allStale: number;
  /** 打开用例弹窗看三图 */
  onInspect(id: string): void;
  /** 主区预览切到该用例 */
  onPreview(item: VisualCaseView): void;
  /** 收起面板 */
  onCollapse(): void;
}

/** 取相邻边界状态，首尾循环 */
function stepCase(state: LabCase, delta: number): LabCase {
  const index = Math.max(
    0,
    LAB_CASES.findIndex(option => option.key === state)
  );
  const next = (index + delta + LAB_CASES.length) % LAB_CASES.length;
  return LAB_CASES[next]?.key ?? state;
}

/** 组件工作台右侧面板 */
export function LabParams({
  schema,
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
  onRunAllCases,
  allStale,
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
          <SchemaForm
            key={schema.interface}
            schema={schema}
            value={payload}
            onChange={onPayload}
            onReset={onReset}
            rawLabel="原始载荷"
            rawHook
            leading={
              <div className="param">
                <span className="paramHead">
                  <span className="paramName">边界状态</span>
                </span>
                <div className="paramStep">
                  <button
                    type="button"
                    className="paramStepBtn"
                    aria-label="上一个边界状态"
                    onClick={() => {
                      onState(stepCase(state, -1));
                    }}
                  >
                    ‹
                  </button>
                  <select
                    className="paramInput"
                    aria-label="边界状态"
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
                  <button
                    type="button"
                    className="paramStepBtn"
                    aria-label="下一个边界状态"
                    onClick={() => {
                      onState(stepCase(state, 1));
                    }}
                  >
                    ›
                  </button>
                </div>
              </div>
            }
          />
        </div>
      ) : (
        <LabCaseList
          key={schema.interface}
          cases={cases}
          runs={runs}
          busy={busy}
          emptyText="这个组件还没有视觉用例。"
          allStale={allStale}
          onRunAllCases={onRunAllCases}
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
