/**
 * 悬停浮窗
 *
 * 职责：按锚点定位并渲染玻璃浮窗，内容由调用方给。
 * 边界：不取数、不判内容，开合与载荷由 useHoverCard 给。
 */
import { HoverCard as NoirHoverCard } from '@noir/ui';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

/** 离开锚点后延迟关闭的毫秒数 */
const LEAVE_DELAY = 80;

/** 展开方向 */
export type HoverCardPlacement = 'right' | 'left';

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

/** 交给组件库处理锚点定位 */
export function HoverCard({ anchor, open, placement, label, children }: HoverCardProps): ReactNode {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    setDismissed(false);
  }, [anchor, open]);
  return (
    <NoirHoverCard
      title={label}
      anchorElement={anchor}
      placement={placement}
      open={open && !dismissed}
      onOpenChange={v => setDismissed(!v)}
    >
      {children}
    </NoirHoverCard>
  );
}
