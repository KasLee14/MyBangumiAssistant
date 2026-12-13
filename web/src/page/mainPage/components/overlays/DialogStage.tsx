/**
 * 浮层挂载点
 *
 * 职责：承载设置与评估用例弹窗，统一遮罩与进退场。
 * 边界：不渲染弹窗内容，内容由弹窗提供。
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import {
  evalCaseClosed,
  selectEvalCaseId,
  selectSettingsOpen,
  useActions,
  useAppDispatch,
  useAppSelector
} from '../../../../store';
import { InlineDialogContext } from '../dialog/Modal';
import { SettingsDialog } from '../dialog/SettingsDialog';
import { EvalCaseDialog } from '../eval/EvalCaseDialog';

/** 弹窗标识 */
type DialogId = 'settings' | 'evalCase';

/** 退场时长，与样式里的遮罩动画一致 */
const EXIT_MS = 190;

/** 弹窗表面的尺寸 */
interface SurfaceSize {
  /** 宽 */
  width: number;
  /** 高 */
  height: number;
}

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 浮层挂载点 */
export function DialogStage(): ReactNode {
  const actions = useActions();
  const dispatch = useAppDispatch();
  const settingsOpen = useAppSelector(selectSettingsOpen);
  const evalCaseId = useAppSelector(selectEvalCaseId);
  const pane = useAppSelector(state => state.ui.settingsPane);
  const activeId: DialogId | null = settingsOpen
    ? 'settings'
    : evalCaseId === null
      ? null
      : 'evalCase';

  const [mounted, setMounted] = useState<DialogId | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [entered, setEntered] = useState(false);
  const size = useRef<SurfaceSize | null>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mounted === null) {
      setEntered(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setEntered(true);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [mounted]);

  useEffect(() => {
    if (activeId !== null) {
      setMounted(activeId);
      setLeaving(false);
      return;
    }
    if (mounted === null) return;
    if (calm()) {
      setMounted(null);
      return;
    }
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setMounted(null);
      setLeaving(false);
    }, EXIT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [activeId, mounted]);

  /** 内容换屏时让表面尺寸连续变化 */
  useLayoutEffect(() => {
    const surface = host.current?.querySelector<HTMLElement>('.modalSurface');
    if (surface === null || surface === undefined) return;
    const next = { width: surface.offsetWidth, height: surface.offsetHeight };
    const before = size.current;
    size.current = next;
    if (before === null || calm()) return;
    if (Math.abs(before.width - next.width) < 1 && Math.abs(before.height - next.height) < 1)
      return;
    surface.animate(
      [
        { width: `${before.width}px`, height: `${before.height}px` },
        { width: `${next.width}px`, height: `${next.height}px` }
      ],
      { duration: 250, easing: 'cubic-bezier(0.32, 0, 0.18, 1)' }
    );
  });

  if (mounted === null) return null;

  const close = (): void => {
    if (mounted === 'settings') actions.closeSettings();
    else dispatch(evalCaseClosed());
  };

  return (
    <div
      ref={host}
      className="modalOverlay"
      data-leaving={leaving ? 'true' : 'false'}
      data-pane={pane ?? ''}
      data-entered={entered ? 'true' : 'false'}
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <InlineDialogContext.Provider value>
        {mounted === 'settings' ? (
          <SettingsDialog leaving={leaving} />
        ) : (
          <EvalCaseDialog caseId={evalCaseId} />
        )}
      </InlineDialogContext.Provider>
    </div>
  );
}
