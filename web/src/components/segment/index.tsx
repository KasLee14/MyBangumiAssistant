/**
 * 橡皮分段
 *
 * 职责：两段式切换，滑块先横向拉长跨过两槽再收缩到目标。
 * 边界：只做展示与交互，分段值与切换由调用方传入。
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

/** 一个分段 */
export interface SegmentItem {
  /** 分段值 */
  readonly value: string;
  /** 分段文案 */
  readonly label: string;
}

/** 橡皮分段入参 */
export interface SegmentProps {
  /** 分段清单 */
  readonly items: readonly SegmentItem[];
  /** 当前值 */
  readonly value: string;
  /** 切换回调 */
  readonly onChange: (value: string) => void;
  /** 尺寸档；侧栏里用 sm */
  readonly size?: 'md' | 'sm';
}

/** 橡皮分段 */
export function Segment({ items, value, onChange, size = 'md' }: SegmentProps): ReactNode {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const thumb = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | null>(null);

  /** 把滑块落到某个按钮上；animate 为真时走过渡 */
  const place = (element: HTMLButtonElement | undefined, animate: boolean): void => {
    const target = thumb.current;
    if (target === null || element === undefined) return;
    target.style.transition = animate
      ? 'left .3s cubic-bezier(.23,1,.32,1), width .3s cubic-bezier(.23,1,.32,1)'
      : 'none';
    target.style.left = `${element.offsetLeft}px`;
    target.style.width = `${element.offsetWidth}px`;
    if (!animate) {
      void target.offsetHeight;
      target.style.transition = '';
    }
  };

  useLayoutEffect(() => {
    const target = thumb.current;
    const element = buttons.current.get(value);
    if (target === null || element === undefined) return;
    if (target.style.width === '' || target.style.width === '0px') place(element, false);
  }, [value, items.length]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const change = (next: string): void => {
    if (next === value) return;
    const from = buttons.current.get(value);
    const to = buttons.current.get(next);
    const target = thumb.current;
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (from !== undefined && to !== undefined && target !== null) {
      const left = Math.min(from.offsetLeft, to.offsetLeft);
      const right = Math.max(from.offsetLeft + from.offsetWidth, to.offsetLeft + to.offsetWidth);
      target.style.transition = 'left .1s ease, width .1s ease';
      target.style.left = `${left}px`;
      target.style.width = `${right - left}px`;
      timer.current = window.setTimeout(() => {
        timer.current = null;
        target.style.transition =
          'left .3s cubic-bezier(.23,1,.32,1), width .3s cubic-bezier(.23,1,.32,1)';
        target.style.left = `${to.offsetLeft}px`;
        target.style.width = `${to.offsetWidth}px`;
      }, 90);
    }
    onChange(next);
  };

  return (
    <div
      className="rs"
      role="radiogroup"
      aria-label="配置视图"
      data-size={size === 'sm' ? 'sm' : undefined}
    >
      {items.map(item => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={item.value === value}
          className="rs-item"
          data-on={item.value === value ? '1' : undefined}
          ref={element => {
            if (element === null) buttons.current.delete(item.value);
            else buttons.current.set(item.value, element);
          }}
          onClick={() => {
            change(item.value);
          }}
        >
          {item.label}
        </button>
      ))}
      <span className="rs-thumb" ref={thumb} aria-hidden="true" />
    </div>
  );
}
