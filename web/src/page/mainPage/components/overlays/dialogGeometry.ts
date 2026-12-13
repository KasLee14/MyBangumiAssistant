/**
 * 弹窗尺寸过渡
 *
 * 职责：页面切换时让弹窗表面从当前可见尺寸连续过渡到新尺寸。
 * 边界：只动宽高，不碰遮罩、内容与退场。
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

/** 尺寸过渡时长，与演示方案一致 */
const DURATION_MS = 295;

/** 尺寸过渡缓动，与演示方案一致 */
const EASING = 'cubic-bezier(.32, 0, .18, 1)';

/** 弹窗表面尺寸 */
interface SurfaceSize {
  /** 宽 */
  width: number;
  /** 高 */
  height: number;
}

/** 取布局尺寸；忽略入场与退场的 transform */
function sizeOf(node: HTMLElement): SurfaceSize {
  const style = getComputedStyle(node);
  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0) return { width, height };
  return { width: node.offsetWidth, height: node.offsetHeight };
}

/** 宽高在亚像素内一致就算同一尺寸 */
function sameSize(left: SurfaceSize, right: SurfaceSize): boolean {
  return Math.abs(left.width - right.width) < 0.5 && Math.abs(left.height - right.height) < 0.5;
}

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 让弹窗表面在页面切换时连续变形 */
export function useDialogGeometry(
  host: RefObject<HTMLDivElement | null>,
  mounted: boolean,
  key: string
): void {
  const stable = useRef<SurfaceSize | null>(null);
  const visual = useRef<SurfaceSize | null>(null);
  const animation = useRef<Animation | null>(null);
  const frame = useRef(0);
  const sync = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const root = host.current;
    if (!mounted || root === null) return;

    /** 停掉旧动画与逐帧采样，保留当前可见尺寸 */
    const release = (): void => {
      if (frame.current !== 0) {
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      }
      if (animation.current !== null) {
        animation.current.cancel();
        animation.current = null;
      }
    };

    /** 从当前可见尺寸过渡到新尺寸 */
    const run = (node: HTMLElement, from: SurfaceSize, to: SurfaceSize): void => {
      node.setAttribute('data-sizing', 'true');
      const next = node.animate(
        [
          { width: `${from.width}px`, height: `${from.height}px` },
          { width: `${to.width}px`, height: `${to.height}px` }
        ],
        { duration: DURATION_MS, easing: EASING }
      );
      animation.current = next;
      visual.current = from;
      const sample = (): void => {
        const current = sizeOf(node);
        if (current.width > 0) visual.current = current;
        frame.current = requestAnimationFrame(sample);
      };
      frame.current = requestAnimationFrame(sample);
      next.onfinish = (): void => {
        if (animation.current !== next) return;
        animation.current = null;
        if (frame.current !== 0) {
          cancelAnimationFrame(frame.current);
          frame.current = 0;
        }
        node.removeAttribute('data-sizing');
      };
    };

    /** 按当前布局重算目标尺寸 */
    const measure = (): void => {
      const node = root.querySelector<HTMLElement>('.modalSurface');
      if (node === null) return;
      const running = animation.current !== null;
      const from = running ? visual.current : stable.current;
      release();
      node.removeAttribute('data-sizing');
      const natural = sizeOf(node);
      if (natural.width <= 0) return;
      stable.current = natural;
      if (from === null || calm()) return;
      if (!running && sameSize(from, natural)) return;
      run(node, from, natural);
    };

    sync.current = measure;
    measure();

    const observer = new MutationObserver(measure);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      if (sync.current === measure) sync.current = null;
      release();
      stable.current = null;
      visual.current = null;
    };
  }, [host, mounted]);

  useLayoutEffect(() => {
    if (mounted) sync.current?.();
  }, [key, mounted]);
}
