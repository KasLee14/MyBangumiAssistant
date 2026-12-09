/**
 * 模板工作台预览
 *
 * 职责：在聊天流外壳里渲染当前模板的示例参数。
 * 边界：只读模板参数，不解释载荷、不取数。
 */
import type { ReactNode } from 'react';

import { ContentErrorBoundary } from '../../../components/content';
import { TemplateStage } from '../../../components/views';
import type { TemplatePreview } from '../../../components/views';
import { LabStream } from './LabStream';

/** 模板工作台预览入参 */
export interface TemplateWorkbenchProps {
  /** 当前模板 */
  readonly template: TemplatePreview;
  /** 当前模板参数 */
  readonly props: unknown;
}

/** 模板工作台预览 */
export function TemplateWorkbench({ template, props }: TemplateWorkbenchProps): ReactNode {
  return (
    <LabStream title={template.name} id={template.id} note="模板参数" hook="template">
      <ContentErrorBoundary kind={`template:${template.id}`} data={props}>
        <TemplateStage template={template} props={props} />
      </ContentErrorBoundary>
    </LabStream>
  );
}
