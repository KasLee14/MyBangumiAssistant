/**
 * 块级滚动入场
 *
 * 职责：内容块进入滚动视口时淡入上移，只播一次。
 * 边界：不接管子内容布局；减少动效时直接显示。
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { DURATION, SHIFT } from '../../constants/motion';

import './BlockReveal.css';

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
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const root = container === undefined ? null : document.querySelector(container);
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { root, threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [container, threshold]);

  const style = {
    '--blockReveal-shift': `${SHIFT.reveal}px`,
    '--blockReveal-duration': `${DURATION.reveal}s`
  } as CSSProperties;

  return (
    <div
      ref={ref}
      className={className === undefined ? 'blockReveal' : `blockReveal ${className}`}
      data-shown={shown ? 'true' : 'false'}
      style={style}
    >
      {children}
    </div>
  );
}
