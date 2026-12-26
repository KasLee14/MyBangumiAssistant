/**
 * 块级滚动入场
 *
 * 职责：内容块进入滚动视口时淡入上移，只播一次。
 * 边界：不接管子内容布局；减少动效时直接显示。
 */
import { useScrollReveal } from '@noir/ui/motion';
import type { ReactNode } from 'react';

import { DURATION } from '../../constants/motion';

/** 入参 */
export interface BlockRevealProps {
  /** 子内容 */
  children: ReactNode;
  /** 滚动容器选择器，缺省看视口 */
  container?: string;
  /** 可见比例阈值 */
  threshold?: number;
  /** 附加类名 */
  className?: string;
}

/** 内容块的滚动入场容器 */
export function BlockReveal({
  children,
  container,
  threshold = 0.05,
  className
}: BlockRevealProps): ReactNode {
  const ref = useScrollReveal({
    root: container ?? null,
    threshold,
    margin: 0,
    duration: DURATION.reveal * 1000
  });
  return (
    <div ref={ref} className={className === undefined ? 'blockReveal' : 'blockReveal ' + className}>
      {children}
    </div>
  );
}
