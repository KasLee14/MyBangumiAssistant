/**
 * 会话滚动跟随
 *
 * 职责：用阻尼滚动跟随新增内容，并识别用户主动上滚。
 * 边界：只管滚动位置，不改消息与布局。
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** 阻尼滚动的收敛角速度 */
const OMEGA = 20;
/** 判定到位的像素阈值 */
const NEAR_BOTTOM = 3;
/** 记为程序滚动的容差 */
const WRITTEN_SLOP = 0.6;

/** 跟随入参 */
export interface FollowOptions {
  /** 滚动容器 */
  scroller: RefObject<HTMLElement | null>;
  /** 内容流 */
  content: RefObject<HTMLElement | null>;
  /** 会话标识：变化时立刻贴底 */
  sessionId: string;
  /** 用户消息条数：增加时恢复跟随 */
  sentCount: number;
  /** 是否已经挂上内容流 */
  enabled: boolean;
}

/** 跟随结果 */
export interface FollowResult {
  /** 是否停在底部附近 */
  atBottom: boolean;
  /** 恢复跟随并滑到底部 */
  pin(): void;
  /** 暂停跟随 */
  detach(): void;
}

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 会话滚动跟随 */
export function useConversationFollow({
  scroller,
  content,
  sessionId,
  sentCount,
  enabled
}: FollowOptions): FollowResult {
  const [atBottom, setAtBottom] = useState(true);
  const followers = useRef<{ pin(): void; detach(): void }>({
    pin: () => undefined,
    detach: () => undefined
  });

  const pin = useCallback((): void => {
    followers.current.pin();
  }, []);
  const detach = useCallback((): void => {
    followers.current.detach();
  }, []);

  useLayoutEffect(() => {
    if (!enabled) return;
    const node = scroller.current;
    const flow = content.current;
    if (node === null || flow === null) return;
    let written = -1;
    let pressed = false;
    let frame = 0;
    let last = 0;
    let y = 0;
    let velocity = 0;
    let attached = true;
    node.style.scrollBehavior = 'auto';

    const max = (): number => Math.max(0, node.scrollHeight - node.clientHeight);
    const write = (pos: number): void => {
      y = pos;
      node.scrollTop = pos;
      written = node.scrollTop;
    };
    const stop = (): void => {
      cancelAnimationFrame(frame);
      frame = 0;
      velocity = 0;
      last = 0;
    };
    const settle = (): void => {
      setAtBottom(attached);
    };
    const tick = (now: number): void => {
      frame = 0;
      if (!attached) return;
      const target = max();
      if (calm()) {
        write(target);
        settle();
        return;
      }
      const dt = Math.max(1, Math.min(20, last === 0 ? 10 : now - last)) / 1000;
      last = now;
      const delta = y - target;
      const drag = Math.exp(-OMEGA * dt);
      const impulse = velocity + OMEGA * delta;
      const next = target + (delta + impulse * dt) * drag;
      velocity = (velocity - OMEGA * impulse * dt) * drag;
      if (Math.abs(next - target) < 0.35 && Math.abs(velocity) < 10) {
        write(target);
        last = 0;
        velocity = 0;
        settle();
        return;
      }
      write(next);
      settle();
      frame = requestAnimationFrame(tick);
    };
    const sync = (): void => {
      if (!attached) return;
      const target = max();
      if (y > target) {
        stop();
        write(target);
        settle();
        return;
      }
      if (calm()) {
        stop();
        write(target);
        settle();
        return;
      }
      if (frame === 0 && Math.abs(y - target) > 0.35) frame = requestAnimationFrame(tick);
    };
    const push = (): void => {
      attached = true;
      settle();
      stop();
      y = node.scrollTop;
      sync();
    };
    const leave = (): void => {
      attached = false;
      settle();
      stop();
    };
    const onWheel = (event: WheelEvent): void => {
      if (event.deltaY < 0) leave();
    };
    const onScroll = (): void => {
      if (Math.abs(node.scrollTop - written) < WRITTEN_SLOP) return;
      stop();
      y = node.scrollTop;
      attached = max() - y < NEAR_BOTTOM;
      settle();
    };
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target;
      if (target instanceof Element && target.closest('textarea,input') !== null) return;
      if (event.key === 'PageUp' || event.key === 'Home' || event.key === 'ArrowUp') leave();
    };
    const onDown = (event: PointerEvent): void => {
      pressed =
        event.pointerType === 'touch' || event.clientX >= node.getBoundingClientRect().right - 15;
      if (pressed) leave();
    };
    const onUp = (): void => {
      if (!pressed) return;
      pressed = false;
      if (max() - node.scrollTop < 4) push();
    };

    const observer = new ResizeObserver(sync);
    observer.observe(flow);
    observer.observe(node);
    node.addEventListener('wheel', onWheel, { passive: true });
    node.addEventListener('scroll', onScroll, { passive: true });
    node.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    document.addEventListener('keydown', onKey);
    write(max());
    y = node.scrollTop;
    followers.current = { pin: push, detach: leave };
    settle();

    return () => {
      stop();
      observer.disconnect();
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('keydown', onKey);
      followers.current = { pin: () => undefined, detach: () => undefined };
    };
  }, [scroller, content, enabled, sessionId]);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (node === null) return;
    setAtBottom(true);
    node.scrollTop = node.scrollHeight;
  }, [sessionId, scroller]);

  const previousSent = useRef(sentCount);
  useEffect(() => {
    if (sentCount === previousSent.current) return;
    previousSent.current = sentCount;
    followers.current.pin();
  }, [sentCount]);

  return { atBottom, pin, detach };
}
