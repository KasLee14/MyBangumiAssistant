/**
 * 折叠图标
 *
 * 职责：提供折叠与展开侧栏按钮共用的 三横线与分栏图标。
 * 边界：只画形状，不含交互与业务语义。
 */
import type { ReactNode } from 'react';

/** 折叠或展开侧栏 */
export function PanelIcon({ variant = 'menu' }: { variant?: 'menu' | 'sidebar' }): ReactNode {
  if (variant === 'sidebar') {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M10 4v16M6.5 8v3" />
      </svg>
    );
  }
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
