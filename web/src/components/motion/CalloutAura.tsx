/**
 * 提示卡流光层
 *
 * 职责：在提示卡背后铺两条反向移动的渐变光带。
 * 边界：纯装饰不接收子内容；减少动效时静止。
 */
import { type ReactNode } from 'react';

import './CalloutAura.css';

/** 装饰用的流光层 */
export function CalloutAura({ className }: { className?: string }): ReactNode {
  const rootClass = className === undefined ? 'calloutAura' : `calloutAura ${className}`;

  return (
    <span className={rootClass} aria-hidden="true">
      <span className="calloutAuraBeam calloutAuraBeam--bottom" />
      <span className="calloutAuraBeam calloutAuraBeam--top" />
    </span>
  );
}
