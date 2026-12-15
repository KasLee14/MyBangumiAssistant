/**
 * 右栏图标
 *
 * 职责：绘制参数和用例共用的线形图标。
 * 边界：操作名称与交互由按钮提供。
 */
import type { ReactNode } from 'react';

/** 定义面板图标路径 */
const paths = {
  right: 'm9 6 6 6-6 6',
  plus: 'M5 12h14 M12 5v14',
  reset: 'M4 10a8 8 0 1 1 1.3 7 M4 4v6h6',
  code: 'm7 7-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
  rows: 'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',
  cards: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  bin: 'M4 6h16 M7 6l1 15h8l1-15 M9 6V3h6v3 M10.5 10v7 M13.5 10v7',
  tuning: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zm6 10h4v6h-4z',
  copy: 'M8 8h12v13H8zM15 5V3H4v13h1',
  play: 'M6 4v16l13-8z',
  check: 'm4 12 5 5 11-11',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  close: 'M6 6l12 12M6 18 18 6',
  eye: 'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};

/** 绘制右栏图标 */
export function LabIcon({ name }: { name: keyof typeof paths }): ReactNode {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
