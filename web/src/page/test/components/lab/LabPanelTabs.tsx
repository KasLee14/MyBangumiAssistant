/**
 * 参数面板标题行
 *
 * 职责：渲染「参数」标题与收起入口。
 * 边界：只做标题与收起，不渲染面板内容。
 */
import type { ReactNode } from 'react';

import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { LabIcon } from './LabIcon';

/** 标题行入参 */
export interface LabPanelTabsProps {
  /** 收起回调 */
  onCollapse(): void;
}

/** 参数面板标题行 */
export function LabPanelTabs({ onCollapse }: LabPanelTabsProps): ReactNode {
  return (
    <div className="testLabTabs" aria-label="右侧面板">
      <span className="testLabTab" data-on="true">
        <LabIcon name="tuning" /> 参数
      </span>
      <button
        type="button"
        className="testLabCollapse"
        onClick={onCollapse}
        title="收起参数面板"
        aria-label="收起参数面板"
      >
        <PanelIcon />
      </button>
    </div>
  );
}
