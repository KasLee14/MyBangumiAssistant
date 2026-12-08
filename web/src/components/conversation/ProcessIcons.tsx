/**
 * 过程区图标
 *
 * 职责：按工具族给出 14px 描边图标。
 * 边界：不含业务语义，只画形状。
 */
import type { ReactNode } from 'react';

import type { ToolFamily } from '../../types/protocol';

/** 工具族的路径表 */
const PATHS: Readonly<Record<ToolFamily, ReactNode>> = {
  search: (
    <>
      <circle cx="6.2" cy="6.2" r="3.7" />
      <path d="M9 9l3 3" />
    </>
  ),
  detail: (
    <>
      <path d="M3.5 2.5h5l2.5 2.5v6.5h-7.5z" />
      <path d="M8.5 2.5V5H11" />
    </>
  ),
  list: (
    <>
      <path d="M5 4h6.5M5 7h6.5M5 10h6.5" />
      <circle cx="2.9" cy="4" r=".7" />
      <circle cx="2.9" cy="7" r=".7" />
      <circle cx="2.9" cy="10" r=".7" />
    </>
  ),
  image: (
    <>
      <rect x="2.5" y="3" width="9" height="8" rx="1.4" />
      <circle cx="5.4" cy="5.9" r=".9" />
      <path d="M2.9 9.6l2.6-2.2 2.4 1.7 1.6-1.2 1.9 1.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="2.5" y="3.2" width="9" height="7.8" rx="1.4" />
      <path d="M2.5 5.8h9M5 2.2v2M9 2.2v2" />
    </>
  ),
  write: (
    <>
      <path d="M3 11l.7-2.4 5.2-5.2 1.7 1.7-5.2 5.2z" />
      <path d="M8.4 3.9l1.7 1.7" />
    </>
  ),
  batch: (
    <>
      <path d="M2.5 4h6.5M2.5 7h6.5M2.5 10h3.5" />
      <path d="M8.6 10.2l1.3 1.3 2.4-2.9" />
    </>
  ),
  candidate: <path d="M2.5 3h9l-3.4 4.2v3.4l-2.2 1.3V7.2z" />,
  single: (
    <>
      <circle cx="7" cy="7" r="4.2" />
      <circle cx="7" cy="7" r="1.1" />
    </>
  ),
  tools: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <path d="M5.3 7h3.4" />
    </>
  )
};

/** 工具行图标 */
export function ProcessIcon({
  family,
  className
}: {
  family: ToolFamily;
  className: string;
}): ReactNode {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[family]}
    </svg>
  );
}

/** 思考行图标 */
export function ReasoningIcon({ className }: { className: string }): ReactNode {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 2.4l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" />
    </svg>
  );
}

/** 展开指示箭头 */
export function ChevronIcon({ className }: { className: string }): ReactNode {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
