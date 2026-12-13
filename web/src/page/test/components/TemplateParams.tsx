/**
 * 模板工作台右侧面板
 *
 * 职责：分「参数 / 视觉用例」两页，参数页按接口 schema 生成，用例页看模板用例。
 * 边界：只改模板参数，不解释结果载荷。
 */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import type { VisualCaseView, VisualRunView } from '../../../types/protocol';
import type { ParamSchema } from '../types/paramSchema';
import { LabCaseList } from './lab/LabCaseList';
import { LabPanelTabs, type LabPanelTab } from './lab/LabPanelTabs';
import { SchemaForm } from './lab/SchemaForm';

/** 模板参数面板入参 */
export interface TemplateParamsProps {
  /** 模板标识 */
  readonly template: string;
  /** 接口 schema */
  readonly schema: ParamSchema;
  /** 当前模板参数 */
  readonly props: unknown;
  /** 该模板自己的视觉用例 */
  readonly cases: readonly VisualCaseView[];
  /** 用例 id 到分组键 */
  readonly caseGroups?: ReadonlyMap<string, string> | undefined;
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

/** 模板工作台右侧面板 */
export function TemplateParams({
  template,
  schema,
  props,
  cases,
  caseGroups,
  runs,
  busy,
  onProps,
  onReset,
  onRunCase,
  onRunAll,
  onRunFailed,
  onRunAllCases,
  allStale,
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
          <SchemaForm
            leading={
              <Link className="paramBtn" to={'/test?tab=regression&suite=mock&target=' + template}>
                交互回归
              </Link>
            }
            key={schema.interface}
            schema={schema}
            value={props}
            onChange={onProps}
            onReset={onReset}
          />
        </div>
      ) : (
        <LabCaseList
          key={schema.interface}
          cases={cases}
          runs={runs}
          busy={busy}
          emptyText="这个模板还没有视觉用例。"
          allStale={allStale}
          groupOf={caseGroups === undefined ? undefined : item => caseGroups.get(item.id)}
          order={schema.fields.map(field => field.name)}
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
