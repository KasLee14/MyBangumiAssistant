/**
 * 模板导航列表
 *
 * 职责：按分组列出十二个模板并提供选中。
 * 边界：只做导航，不查询、不预览。
 */
import type { ReactNode } from 'react';

import type { TemplatePreview } from '../../../../components/views';
import { LabList } from './LabList';

/** 模板列表入参 */
export interface LabTemplateListProps {
  /** 全部模板 */
  readonly templates: readonly TemplatePreview[];
  /** 当前模板 */
  readonly current: string;
  /** 选中回调 */
  onSelect(id: string): void;
}

/** 模板导航列表 */
export function LabTemplateList({ templates, current, onSelect }: LabTemplateListProps): ReactNode {
  return (
    <LabList
      title="模板"
      hook="template"
      items={templates.map(template => ({
        key: template.id,
        name: template.name,
        sub: template.id,
        unit: template.unit
      }))}
      current={current}
      onSelect={onSelect}
    />
  );
}
