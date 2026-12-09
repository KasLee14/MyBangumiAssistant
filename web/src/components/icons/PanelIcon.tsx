/**
 * 折叠图标
 *
 * 职责：提供折叠与展开侧栏按钮共用的 16px 三横线图标。
 * 边界：只画形状，不含交互与业务语义。
 */
import type { ReactNode } from 'react';

/** 折叠或展开侧栏 */
export function PanelIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
