/**
 * 参数面板页签
 *
 * 职责：渲染参数/视觉用例两页，并提供收起入口。
 * 边界：只做页签与收起，不渲染面板内容。
 */
import type { ReactNode } from 'react';

import { PanelIcon } from '../../../../components/icons/PanelIcon';
import { LabIcon } from './LabIcon';

/** 面板页 */
export type LabPanelTab = 'params' | 'cases';

/** 页签入参 */
export interface LabPanelTabsProps {
  /** 当前页 */
  readonly active: LabPanelTab;
  /** 视觉用例条数 */
  readonly caseCount: number;
  /** 切页回调 */
  onChange(tab: LabPanelTab): void;
  /** 收起回调 */
  onCollapse(): void;
}

/** 参数面板页签 */
export function LabPanelTabs({
  active,
  caseCount,
  onChange,
  onCollapse
}: LabPanelTabsProps): ReactNode {
  return (
    <div className="testLabTabs" role="tablist" aria-label="右侧面板">
      <button
        type="button"
        className="testLabTab"
        role="tab"
        aria-selected={active === 'params'}
        data-on={active === 'params' ? 'true' : 'false'}
        onClick={() => {
          onChange('params');
        }}
      >
        <LabIcon name="tuning" /> 参数
      </button>
      <button
        type="button"
        className="testLabTab"
        role="tab"
        aria-selected={active === 'cases'}
        data-on={active === 'cases' ? 'true' : 'false'}
        onClick={() => {
          onChange('cases');
        }}
      >
        <LabIcon name="play" /> 视觉用例
        <span className="testLabTabCount">{caseCount}</span>
      </button>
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
