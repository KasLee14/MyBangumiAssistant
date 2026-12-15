/**
 * 悬停浮窗
 *
 * 职责：按锚点定位并渲染玻璃浮窗，内容由调用方给。
 * 边界：不取数、不判内容，开合与载荷由 useHoverCard 给。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';

/** 浮窗与锚点的间距 */
const CARD_GAP = 8;
/** 浮窗距视口的最小留白 */
const CARD_MARGIN = 12;
/** 离开锚点后延迟关闭的毫秒数 */
const LEAVE_DELAY = 80;

/** 展开方向 */
export type HoverCardPlacement = 'right' | 'left';

/** 浮窗定位坐标 */
interface CardPoint {
  /** 视口左边距 */
  left: number;
  /** 视口上边距 */
  top: number;
}

/** 锚点事件集 */
export interface HoverCardEvents {
  /** 指针进入锚点 */
  onPointerEnter(event: PointerEvent<HTMLElement>): void;
  /** 指针离开锚点 */
  onPointerLeave(): void;
}

/** 悬停状态与锚点 */
export interface HoverCardControl<T> {
  /** 当前悬停载荷 */
  payload: T | null;
  /** 锚点元素 */
  anchor: HTMLElement | null;
  /** 生成锚点事件 */
  bind(value: T): HoverCardEvents;
}

/** 浮窗入参 */
export interface HoverCardProps {
  /** 锚点元素；为空时不渲染 */
  anchor: HTMLElement | null;
  /** 是否展开 */
  open: boolean;
  /** 展开方向 */
  placement: HoverCardPlacement;
  /** 无障碍名 */
  label: string;
  /** 浮窗内容 */
  children: ReactNode;
}

/** 生成悬停状态与锚点事件 */
export function useHoverCard<T>(): HoverCardControl<T> {
  const [state, setState] = useState<{ value: T; anchor: HTMLElement } | null>(null);
  const timer = useRef(0);

  const enter = useCallback(
    (value: T) =>
      (event: PointerEvent<HTMLElement>): void => {
        if (event.pointerType === 'touch') return;
        if (timer.current !== 0) {
          clearTimeout(timer.current);
          timer.current = 0;
        }
        setState({ value, anchor: event.currentTarget });
      },
    []
  );

  const leave = useCallback((): void => {
    if (timer.current !== 0) return;
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      setState(null);
    }, LEAVE_DELAY);
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== 0) clearTimeout(timer.current);
    },
    []
  );

  const bind = useCallback(
    (value: T): HoverCardEvents => ({
      onPointerEnter: enter(value),
      onPointerLeave: leave
    }),
    [enter, leave]
  );

  return {
    payload: state === null ? null : state.value,
    anchor: state === null ? null : state.anchor,
    bind
  };
}

/** 限制到给定区间 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** 悬停浮窗 */
export function HoverCard({ anchor, open, placement, label, children }: HoverCardProps): ReactNode {
  const [point, setPoint] = useState<CardPoint | null>(null);
  const card = useRef<HTMLDivElement>(null);

  const place = useCallback((): void => {
    const node = card.current;
    if (anchor === null || node === null) return;
    if (!anchor.isConnected) {
      setPoint(null);
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    if (
      rect.bottom < 0 ||
      rect.top > viewportHeight ||
      rect.right < 0 ||
      rect.left > viewportWidth
    ) {
      setPoint(null);
      return;
    }
    const raw = placement === 'right' ? rect.right + CARD_GAP : rect.left - CARD_GAP - width;
    setPoint({
      left: clamp(raw, CARD_MARGIN, viewportWidth - width - CARD_MARGIN),
      top: clamp(
        rect.top + (rect.height - height) / 2,
        CARD_MARGIN,
        viewportHeight - height - CARD_MARGIN
      )
    });
  }, [anchor, placement]);

  useLayoutEffect(() => {
    if (!open) {
      setPoint(null);
      return;
    }
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);

  if (!open || anchor === null) return null;

  return createPortal(
    <div
      ref={card}
      className="appHoverCard appGlass"
      role="tooltip"
      aria-label={label}
      style={point ?? { left: 0, top: 0, visibility: 'hidden' }}
    >
      {children}
    </div>,
    document.body
  );
}
