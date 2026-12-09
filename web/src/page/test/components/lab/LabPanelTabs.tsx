/**
 * 参数面板页签
 *
 * 职责：渲染参数/视觉用例两页，并提供收起入口。
 * 边界：只做页签与收起，不渲染面板内容。
 */
import type { ReactNode } from 'react';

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
        参数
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
        {`视觉用例 ${caseCount}`}
      </button>
      <button
        type="button"
        className="testLabCollapse"
        onClick={onCollapse}
        title="收起参数面板"
        aria-label="收起参数面板"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M6 3l5 5-5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
