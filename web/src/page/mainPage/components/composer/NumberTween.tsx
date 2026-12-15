/**
 * 数值递增
 *
 * 职责：把数值从 0 递增到目标值并写入文本。
 * 边界：不处理负数与小数；减少动效时直接显示。
 */
import { useEffect, useRef, type ReactNode } from 'react';

/** 千分位分隔符 */
const GROUP_SEPARATOR = ',';

/** 从 0 递增到目标值 */
export function NumberTween({
  to,
  duration = 0.5,
  separator = ''
}: {
  to: number;
  duration?: number;
  separator?: string;
}): ReactNode {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el === null) return;

    const format = (value: number): string => {
      const text = Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
        Math.round(value)
      );
      return text.replaceAll(GROUP_SEPARATOR, separator);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || duration <= 0) {
      el.textContent = format(to);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - start) / (duration * 1000));
      el.textContent = format(to * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, duration, separator]);

  return <span ref={ref} />;
}
