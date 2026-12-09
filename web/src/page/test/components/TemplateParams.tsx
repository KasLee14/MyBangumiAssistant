/**
 * 模板工作台右侧面板
 *
 * 职责：编辑模板参数，提供字段表单、原始 JSON 与重置。
 * 边界：只改模板参数，不解释结果载荷。
 */
import type { ReactNode } from 'react';

import type { TemplatePreview } from '../../../components/views';
import { LabPayloadForm } from './lab/LabPayloadForm';
import { LabRawPayload } from './lab/LabRawPayload';

/** 模板参数面板入参 */
export interface TemplateParamsProps {
  /** 当前模板 */
  readonly template: TemplatePreview;
  /** 当前模板参数 */
  readonly props: unknown;
  /** 参数变化回调 */
  onProps(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
}

/** 模板工作台右侧面板 */
export function TemplateParams({
  template,
  props,
  onProps,
  onReset
}: TemplateParamsProps): ReactNode {
  return (
    <aside className="testLabSide">
      <div className="testLabSideHead">
        <span className="testLabSideName">{template.name}</span>
        <span className="testLabSideKind">模板参数</span>
      </div>
      <div className="testLabSideBody">
        <p className="testLabSideHint">这里编辑的是模板 props，不是结果载荷。</p>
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
    </aside>
  );
}
