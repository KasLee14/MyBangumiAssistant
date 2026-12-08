/**
 * 橡皮分段
 *
 * 职责：两段式切换，滑块先横向拉长跨过两槽再收缩到目标。
 * 边界：只做展示与交互，分段值与切换由页面传入。
 */
import { useEffect, useRef, type ReactNode } from 'react';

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
}

/** 橡皮分段 */
export function Segment({ items, value, onChange }: SegmentProps): ReactNode {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const thumb = useRef<HTMLSpanElement>(null);

  const place = (el: HTMLButtonElement | undefined, animate: boolean): void => {
    const target = thumb.current;
    if (target === null || el === undefined) return;
    target.style.transition = animate
      ? 'left .3s cubic-bezier(.23,1,.32,1), width .3s cubic-bezier(.23,1,.32,1)'
      : 'none';
    target.style.left = `${el.offsetLeft}px`;
    target.style.width = `${el.offsetWidth}px`;
    if (!animate) {
      void target.offsetHeight;
      target.style.transition = '';
    }
  };

  useEffect(() => {
    place(buttons.current.get(value), false);
  }, [value]);

  const change = (next: string): void => {
    if (next === value) return;
    const from = buttons.current.get(value);
    const to = buttons.current.get(next);
    const target = thumb.current;
    if (from !== undefined && to !== undefined && target !== null) {
      const left = Math.min(from.offsetLeft, to.offsetLeft);
      const right = Math.max(from.offsetLeft + from.offsetWidth, to.offsetLeft + to.offsetWidth);
      target.style.transition = 'left .1s ease, width .1s ease';
      target.style.left = `${left}px`;
      target.style.width = `${right - left}px`;
      window.setTimeout(() => {
        target.style.transition =
          'left .3s cubic-bezier(.23,1,.32,1), width .3s cubic-bezier(.23,1,.32,1)';
        target.style.left = `${to.offsetLeft}px`;
        target.style.width = `${to.offsetWidth}px`;
      }, 90);
    }
    onChange(next);
  };

  return (
    <div className="rs" role="radiogroup" aria-label="配置视图">
      {items.map(item => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={item.value === value}
          className="rs-item"
          data-on={item.value === value ? '1' : undefined}
          ref={el => {
            if (el === null) buttons.current.delete(item.value);
            else buttons.current.set(item.value, el);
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
