/**
 * 组件工作台右侧面板
 *
 * 职责：按结果接口生成载荷编辑、真实请求与边界状态切换。
 * 边界：只读示例与 schema；载荷与请求结果由页面持有。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { REGRESSION_INPUTS, RESULT_SPECS, type ToolResultKind } from '@bgm/contract';

import { requestSample } from '../../../utils/api';
import { LAB_CASES } from '../constants/labViews';
import type { LabCase } from '../types/lab';
import type { ParamSchema } from '../types/paramSchema';
import { LabPanelTabs } from './lab/LabPanelTabs';
import { SchemaForm } from './lab/SchemaForm';

/** 右侧面板入参 */
export interface LabParamsProps {
  /** 目标种类 */
  readonly kind: ToolResultKind;
  /** 当前载荷来源 */
  readonly source: string;
  /** 更新来源 */
  setSource(value: string): void;
  /** 结果接口 schema */
  readonly schema: ParamSchema;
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
  source,
  setSource,
  kind,
  schema,
  payload,
  state,
  onPayload,
  onState,
  onReset,
  onCollapse
}: LabParamsProps): ReactNode {
  const [pending, setPending] = useState(false);
  const ticket = useRef(0);
  useEffect(
    () => () => {
      ticket.current += 1;
    },
    []
  );
  const load = async (): Promise<void> => {
    const id = ++ticket.current;
    setPending(true);
    try {
      const value = await requestSample(kind);
      if (id !== ticket.current) return;
      onState('default');
      onPayload(value);
      setSource('真实响应');
    } catch (error) {
      if (id === ticket.current) setSource('请求失败，保留原预览 · ' + String(error));
    } finally {
      if (id === ticket.current) setPending(false);
    }
  };
  return (
    <aside className="testLabSide">
      <LabPanelTabs onCollapse={onCollapse} />
      <div className="testLabSideBody">
        <SchemaForm
          key={schema.interface}
          schema={schema}
          value={payload}
          onChange={value => {
            ticket.current += 1;
            setPending(false);
            setSource('手动载荷');
            onPayload(value);
          }}
          onReset={() => {
            ticket.current += 1;
            setPending(false);
            setSource('本地样本');
            onReset();
          }}
          rawLabel="原始载荷"
          rawHook
          leading={
            <>
              <div className="param">
                <span className="paramName">{RESULT_SPECS[kind].tool}</span>
                <code className="regInput">{JSON.stringify(REGRESSION_INPUTS[kind])}</code>
                <button
                  type="button"
                  className="paramBtn paramAccent"
                  data-regression-live=""
                  disabled={pending}
                  onClick={() => void load()}
                >
                  发起真实请求
                </button>
                <span role="status" data-regression-source="">
                  {pending ? '请求中' : source}
                  {state !== 'default' ? ' · 模拟边界' : ''}
                </span>
              </div>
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
            </>
          }
        />
      </div>
    </aside>
  );
}
