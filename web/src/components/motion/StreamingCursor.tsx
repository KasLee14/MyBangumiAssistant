/**
 * 流式光标
 *
 * 职责：在流式正文末尾渲染一个闪烁的方块光标。
 * 边界：不接管文本内容；减少动效时保持常亮。
 */
import { type ReactNode } from 'react';

import './StreamingCursor.css';

/** 闪烁的方块光标 */
export function StreamingCursor(): ReactNode {
  return <span className="streamingCursor" aria-hidden="true" />;
}
