/**
 * 模板工作台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页编辑模板参数，用例页看使用该模板的结果用例。
 * 边界：只改模板参数，不解释结果载荷。
 */
import { useState, type ReactNode } from 'react';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import { LabCaseList } from './lab/LabCaseList';
import { LabPanelTabs, type LabPanelTab } from './lab/LabPanelTabs';
import { LabPayloadForm } from './lab/LabPayloadForm';
import { LabRawPayload } from './lab/LabRawPayload';

/** 模板参数面板入参 */
export interface TemplateParamsProps {
  /** 当前模板参数 */
  readonly props: unknown;
  /** 使用该模板的结果用例 */
  readonly cases: readonly VisualCaseView[];
  /** 本次执行结果 */
  readonly runs: readonly VisualRunView[];
  /** 是否有用例在跑 */
  readonly busy: boolean;
  /** 参数变化回调 */
  onProps(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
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
  /** 收起面板 */
  onCollapse(): void;
}

/** 模板工作台右侧面板 */
export function TemplateParams({
  props,
  cases,
  runs,
  busy,
  onProps,
  onReset,
  onRunCase,
  onRunAll,
  onRunFailed,
  onInspect,
  onPreview,
  onCollapse
}: TemplateParamsProps): ReactNode {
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
          <LabPayloadForm payload={props} onChange={onProps} />
          <LabRawPayload
            payload={props}
            onChange={onProps}
            onReset={onReset}
            label="原始参数"
            showHook={false}
          />
          <button type="button" className="testLabReset" onClick={onReset}>
            重置示例
          </button>
        </div>
      ) : (
        <LabCaseList
          cases={cases}
          runs={runs}
          busy={busy}
          emptyText="这个模板还没有视觉用例。"
          showKind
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
