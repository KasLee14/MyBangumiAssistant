/**
 * 轮尾与用量图标
 *
 * 职责：提供复制、完成与用量三枚描边图标。
 * 边界：不含状态，颜色随 currentColor。
 */
import type { ReactNode } from 'react';

/** 复制图标 */
export function CopyIcon(): ReactNode {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" />
      <path d="M10.5 5.5V4.1A1.6 1.6 0 0 0 8.9 2.5H4.1A1.6 1.6 0 0 0 2.5 4.1v4.8a1.6 1.6 0 0 0 1.6 1.6h1.4" />
    </svg>
  );
}

/** 完成图标 */
export function CheckIcon(): ReactNode {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.2 8.6l3 3 6.6-7" />
    </svg>
  );
}

/** 用量图标 */
export function UsageIcon(): ReactNode {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="8" cy="4" rx="4.6" ry="1.8" />
      <path d="M3.4 4v4c0 1 2 1.8 4.6 1.8s4.6-.8 4.6-1.8V4" />
      <path d="M3.4 8v4c0 1 2 1.8 4.6 1.8s4.6-.8 4.6-1.8V8" />
    </svg>
  );
}
