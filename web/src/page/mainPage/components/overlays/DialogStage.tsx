/**
 * 浮层挂载点
 *
 * 职责：承载设置弹窗，统一遮罩与进退场。
 * 边界：不渲染弹窗内容，内容由弹窗提供。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { onDemand } from '../../../../components/onDemand';
import { selectSettingsOpen, useActions, useAppSelector } from '../../../../store';
import { InlineDialogContext } from '../dialog/Modal';
import { useDialogGeometry } from './dialogGeometry';

/** 打开设置时才加载各个设置面板 */
const SettingsDialog = onDemand(
  async () => (await import('../dialog/SettingsDialog')).SettingsDialog
);
/** 退场时长，与样式里的遮罩动画一致 */
const EXIT_MS = 190;

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 浮层挂载点 */
export function DialogStage(): ReactNode {
  const actions = useActions();
  const settingsOpen = useAppSelector(selectSettingsOpen);
  const pane = useAppSelector(state => state.ui.settingsPane);
  const [mounted, setMounted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [entered, setEntered] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useDialogGeometry(host, mounted, `${mounted}:${pane ?? ''}`);

  useEffect(() => {
    if (!mounted) {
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
    if (settingsOpen) {
      setMounted(true);
      setLeaving(false);
      return;
    }
    if (!mounted) return;
    if (calm()) {
      setMounted(false);
      return;
    }
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, EXIT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [settingsOpen, mounted]);

  if (!mounted) return null;

  const close = actions.closeSettings;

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
        <SettingsDialog leaving={leaving} />
      </InlineDialogContext.Provider>
    </div>
  );
}
