/**
 * 组件工作台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页按结果接口生成载荷，用例页跑并查看该组件的用例。
 * 边界：只读目录，不写文件；载荷与用例结果由页面持有。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { REGRESSION_INPUTS, RESULT_SPECS, type ToolResultKind } from '@bgm/contract';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import { requestSample } from '../../../utils/api';
import { LAB_CASES } from '../constants/labViews';
import type { LabCase } from '../types/lab';
import type { ParamSchema } from '../types/paramSchema';
import { LabCaseList } from './lab/LabCaseList';
import { LabPanelTabs, type LabPanelTab } from './lab/LabPanelTabs';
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
  source,
  setSource,
  kind,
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
                  <Link
                    className="paramBtn"
                    to={'/test?tab=regression&suite=component&target=' + kind}
                  >
                    业务回归
                  </Link>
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
