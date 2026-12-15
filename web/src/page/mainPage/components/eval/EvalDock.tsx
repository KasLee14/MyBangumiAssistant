/**
 * 测试台浮窗
 *
 * 职责：可拖动浮标与展开后的面板定位。
 * 边界：只在主界面挂载；拖动不接管全局指针事件。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent
} from 'react';

import { onDemand } from '../../../../components/onDemand';
import type { DockPoint } from '../../../../utils/evalStorage';
import { readDockPoint, writeDockPoint } from '../../../../utils/evalStorage';
import {
  clampDock,
  defaultDock,
  DOCK_MARGIN,
  DRAG_THRESHOLD,
  panelPoint,
  snapDock,
  viewSize,
  type ViewSize
} from '../../utils/evalDrag';

/** 展开测试台时才加载用例面板 */
const EvalPanel = onDemand(async () => (await import('./EvalPanel')).EvalPanel);

/** 面板设计高度；视口更矮时按视口收缩 */
const PANEL_HEIGHT = 560;

/** 拖动中的原始状态 */
interface DragState {
  /** 指针按下时的横坐标 */
  startX: number;
  /** 指针按下时的纵坐标 */
  startY: number;
  /** 按下时浮标的位置 */
  origin: DockPoint;
  /** 松手吸附用它，避免读到旧 state */
  latest: DockPoint;
  /** 是否已经越过拖动阈值 */
  moved: boolean;
}

/** 浮标 + 面板 */
export function EvalDock(): ReactNode {
  const [view, setView] = useState<ViewSize>(viewSize);
  const [point, setPoint] = useState<DockPoint>(() => readDockPoint() ?? defaultDock(viewSize()));
  /** 面板开合：只活在本次会话内，每次加载都收起 */
  const [open, setOpen] = useState<boolean>(false);
  const drag = useRef<DragState | null>(null);

  useEffect(() => {
    const onResize = (): void => {
      const next = viewSize();
      setView(next);
      setPoint(previous => clampDock(previous, next));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const close = useCallback((): void => {
    setOpen(false);
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* 合成事件没有真实指针。 */
      }
      drag.current = {
        startX: event.clientX,
        startY: event.clientY,
        origin: point,
        latest: point,
        moved: false
      };
    },
    [point]
  );

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    const state = drag.current;
    if (state === null) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    state.moved = true;
    state.latest = clampDock({ x: state.origin.x + dx, y: state.origin.y + dy }, viewSize());
    setPoint(state.latest);
  }, []);

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      const state = drag.current;
      drag.current = null;
      if (state === null) return;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* 指针已失效。 */
      }
      if (!state.moved) {
        setOpen(!open);
        return;
      }
      const snapped = snapDock(state.latest, viewSize());
      setPoint(snapped);
      writeDockPoint(snapped);
    },
    [open]
  );

  const dockStyle = useMemo(() => ({ left: point.x, top: point.y }), [point]);
  const panelStyle = useMemo(() => {
    if (!open) return null;
    const height = Math.min(PANEL_HEIGHT, view.height - 2 * DOCK_MARGIN);
    return panelPoint(point, view, height);
  }, [open, point, view]);

  return (
    <>
      <button
        type="button"
        className="evalDock dockButton"
        style={dockStyle}
        data-open={open}
        aria-expanded={open}
        aria-label={open ? '收起测试台' : '打开测试台'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <svg
          className="evalDockIcon"
          width={20}
          height={20}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 18a8 8 0 1 1 16 0" />
          <path d="M12 14l3.5-3.5" />
          <circle cx="12" cy="14" r="1.4" />
        </svg>
      </button>
      {panelStyle === null ? null : (
        <EvalPanel left={panelStyle.x} top={panelStyle.y} onClose={close} />
      )}
    </>
  );
}
