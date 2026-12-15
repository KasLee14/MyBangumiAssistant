/**
 * 模板工作台右侧面板
 *
 * 职责：按接口 schema 生成模板参数表单。
 * 边界：只改模板参数，不解释结果载荷。
 */
import type { ReactNode } from 'react';

import type { ParamSchema } from '../types/paramSchema';
import { LabPanelTabs } from './lab/LabPanelTabs';
import { SchemaForm } from './lab/SchemaForm';

/** 模板参数面板入参 */
export interface TemplateParamsProps {
  /** 接口 schema */
  readonly schema: ParamSchema;
  /** 当前模板参数 */
  readonly props: unknown;
  /** 参数变化回调 */
  onProps(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
  /** 收起面板 */
  onCollapse(): void;
}

/** 模板工作台右侧面板 */
export function TemplateParams({
  schema,
  props,
  onProps,
  onReset,
  onCollapse
}: TemplateParamsProps): ReactNode {
  return (
    <aside className="testLabSide">
      <LabPanelTabs onCollapse={onCollapse} />
      <div className="testLabSideBody">
        <SchemaForm
          key={schema.interface}
          schema={schema}
          value={props}
          onChange={onProps}
          onReset={onReset}
        />
      </div>
    </aside>
  );
}
