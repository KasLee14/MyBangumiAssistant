/**
 * 组件实验室
 *
 * 职责：预览选中种类的载荷，右侧字段表单与原始 JSON 编辑。
 * 边界：只在前端模拟，不请求宿主也不读会话。
 */
import { type ReactNode } from 'react';

import { RESULT_SPECS } from '@bgm/contract';

import { LAB_CASES } from '../constants/labViews';
import type { LabCase, LabView } from '../types/lab';
import { isRecord } from '../utils/labPayload';
import { LabPayloadForm } from './lab/LabPayloadForm';
import { LabPreview } from './lab/LabPreview';
import { LabRawPayload } from './lab/LabRawPayload';

/** 空结果是否有意义：只有列表与日历有 */
function isEmptyable(sample: unknown): boolean {
  if (!isRecord(sample)) return false;
  return Array.isArray(sample.data) || Array.isArray(sample.days);
}

/** 组件实验室入参 */
export interface LabWorkbenchProps {
  /** 当前条目 */
  readonly view: LabView;
  /** 当前载荷 */
  readonly payload: unknown;
  /** 边界状态 */
  readonly state: LabCase;
  /** 载荷变化回调 */
  onPayload(next: unknown): void;
  /** 边界状态变化回调 */
  onState(next: LabCase): void;
  /** 重置为示例 */
  onReset(): void;
}

/** 组件实验室 */
export function LabWorkbench({
  view,
  payload,
  state,
  onPayload,
  onState,
  onReset
}: LabWorkbenchProps): ReactNode {
  const emptyable = isEmptyable(view.sample);
  return (
    <div className="testLabBody">
      <section className="labStage">
        <div className="labTop">
          <span className="labTopCrumb">{`${view.name} · ${view.kind}`}</span>
          <span className="labSpacer" />
          <select
            className="labCaseSelect"
            aria-label="边界状态"
            value={state}
            onChange={event => {
              onState(event.target.value as LabCase);
            }}
          >
            {LAB_CASES.map(option => (
              <option
                key={option.key}
                value={option.key}
                disabled={option.key === 'empty' && !emptyable}
              >
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" className="labGhost" onClick={onReset}>
            重置示例
          </button>
        </div>
        <div className="labChat">
          <div className="labColumn">
            <div className="labAssistant" role="group" aria-label="预览" data-lab-preview="">
              <LabPreview view={view} payload={payload} state={state} />
            </div>
          </div>
        </div>
      </section>
      <aside className="labConfig">
        <div className="labConfigHead">
          载荷
          <span className="labSpacer" />
          {RESULT_SPECS[view.kind].tool}
        </div>
        <div className="labConfigBody">
          <LabPayloadForm payload={payload} onChange={onPayload} />
          <LabRawPayload payload={payload} onChange={onPayload} onReset={onReset} />
        </div>
      </aside>
    </div>
  );
}
