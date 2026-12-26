/**
 * 我的 Bangumi 图标
 *
 * 职责：提供海报墙、资源抽屉与下载队列用的线性图标。
 * 边界：只画形状，不含状态与交互。
 */
import type { ReactNode } from 'react';

/** 图标名 */
export type MeIconName =
  | 'download'
  | 'pause'
  | 'play'
  | 'retry'
  | 'check'
  | 'clock'
  | 'alert'
  | 'plus'
  | 'right'
  | 'left'
  | 'close'
  | 'tune'
  | 'sortName'
  | 'sortSize'
  | 'sync'
  | 'search'
  | 'folder'
  | 'link'
  | 'bell'
  | 'server'
  | 'loader'
  | 'trash'
  | 'external';

/** 图标路径 */
const PATHS: Record<MeIconName, string> = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4v16l12-8z',
  retry: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  check: 'm4 12 5 5L20 6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  alert: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7.5v5m0 3.5v.2',
  plus: 'M12 5v14M5 12h14',
  right: 'm9 6 6 6-6 6',
  left: 'M20 12H4m7-7-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  tune: 'M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6m8 4v6',
  sortName: 'M6 20V4m-4 4 4-4 4 4m2 2 3-7 3 7m-5-2h4m-5 6h6l-6 7h6',
  sortSize: 'M6 4v16m-4-4 4 4 4-4m2-11h10m-10 5h7m-7 5h4',
  sync: 'M20 4v6h-6M4 20v-6h6M20 10a8 8 0 0 0-14-3m-2 7a8 8 0 0 0 14 3',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  folder: 'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z',
  link: 'M9 15l6-6M8 10l-3 3a4.25 4.25 0 0 0 6 6l3-3m-4-8 3-3a4.25 4.25 0 0 1 6 6l-3 3',
  bell: 'M4 17h16c-2-2-2-3-2-7a6 6 0 0 0-12 0c0 4 0 5-2 7Zm6 3c1 1 3 1 4 0',
  server:
    'M5 4h14q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM5 13h14q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2ZM7 7.5h1M7 16.5h1',
  loader: 'M12 3a9 9 0 1 0 9 9',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  external: 'M5 19 19 5M7 5h12v12'
};

/** 一枚图标 */
export function MeIcon({
  name,
  size = 16
}: {
  name: MeIconName;
  size?: number | undefined;
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
