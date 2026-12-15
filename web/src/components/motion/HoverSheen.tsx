/**
 * 悬停掠光
 *
 * 职责：鼠标进入时扫过一道高光，移开不扫回。
 * 边界：只动背景位置；不接管子内容；减少动效时不扫。
 */
import { type ReactNode } from 'react';

import './HoverSheen.css';

/** 掠光容器 */
export function HoverSheen({ children }: { children: ReactNode }): ReactNode {
  return <div className="hoverSheen">{children}</div>;
}
