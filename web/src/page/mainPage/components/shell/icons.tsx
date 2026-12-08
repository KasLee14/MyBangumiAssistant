/**
 * 外壳图标
 *
 * 职责：提供侧栏与气泡共用的八枚 16px 图标。
 * 边界：不含业务语义，只画形状。
 */
import type { ReactNode } from 'react';

/** 图标公共属性 */
const ICON = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  'aria-hidden': true
} as const;

/** 本人账号 */
export function MeIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <circle cx="8" cy="5.4" r="2.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.4 13.2c.5-2.4 2.3-3.7 4.6-3.7s4.1 1.3 4.6 3.7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 折叠或展开侧栏 */
export function PanelIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <path
        d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 新建会话 */
export function EditIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <path d="M2.8 13.2h10.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M4.2 10.4l6.6-6.6 2.2 2.2-6.6 6.6H4.2z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 置顶箭头 */
export function PinIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <path d="M8 12.6V4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M4.8 7.2 8 4l3.2 3.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M4.6 13.6h6.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** 归档收纳盒 */
export function ArchiveIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <rect
        x="2.5"
        y="3"
        width="11"
        height="3.2"
        rx="0.9"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M3.6 6.2v6.1c0 .7.6 1.3 1.3 1.3h6.2c.7 0 1.3-.6 1.3-1.3V6.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M6.4 8.8h3.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** 更多三点 */
export function EllipsisIcon(): ReactNode {
  return (
    <svg {...ICON} fill="currentColor" stroke="none">
      <circle cx="3.4" cy="8" r="1.15" />
      <circle cx="8" cy="8" r="1.15" />
      <circle cx="12.6" cy="8" r="1.15" />
    </svg>
  );
}

/** 工具管理 */
export function WrenchIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 设置 */
export function GearIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
