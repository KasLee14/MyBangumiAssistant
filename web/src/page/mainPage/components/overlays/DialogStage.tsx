/**
 * 浮层挂载点
 *
 * 职责：承载三个弹窗并管理进退场。
 * 边界：不渲染弹窗内容，内容由各弹窗提供。
 */
import { useState, type ReactNode } from 'react';
import { useAppSelector } from '../../../../store/hooks';
import { selectSettingsOpen, selectSessionsOpen } from '../../../../store/selectors';
import { LoginDialog } from '../dialog/LoginDialog';
import { DialogPresenceProvider } from '../dialog/Modal';
import { SessionDialog } from '../dialog/SessionDialog';
import { SettingsDialog } from '../dialog/SettingsDialog';

/** 弹窗固定顺序 */
const DIALOG_IDS = ['login', 'settings', 'sessions'] as const;
/** 弹窗标识 */
type DialogId = typeof DIALOG_IDS[number];

/** 从未打开过的标记 */
const NEVER_OPENED: Record<string, true> = Object.fromEntries(DIALOG_IDS.map(id => [id, true]));

/** 浮层挂载点 */
export function DialogStage(): ReactNode {
  const loginPrompt = useAppSelector(state => state.stream.loginPrompt);
  const settingsOpen = useAppSelector(selectSettingsOpen);
  const sessionsOpen = useAppSelector(selectSessionsOpen);

  const activeId: DialogId | null = loginPrompt ? 'login' : settingsOpen ? 'settings' : sessionsOpen ? 'sessions' : null;

  const [exited, setExited] = useState<Record<string, true>>(NEVER_OPENED);

  if (activeId !== null && exited[activeId]) {
    setExited(previous => {
      const next = { ...previous };
      delete next[activeId];
      return next;
    });
  }

  const render = (id: DialogId): ReactNode => {
    const open = id === activeId;
    if (!open && exited[id]) return null;
    const leaving = !open;
    const onExited = (): void => {
      setExited(previous => (previous[id] ? previous : { ...previous, [id]: true }));
    };
    const wrap = (node: ReactNode): ReactNode => (
      <DialogPresenceProvider key={id} leaving={leaving} onExited={onExited}>{node}</DialogPresenceProvider>
    );
    if (id === 'login') return wrap(<LoginDialog prompt={loginPrompt ?? undefined} leaving={leaving} onExited={onExited} />);
    if (id === 'settings') return wrap(<SettingsDialog leaving={leaving} onExited={onExited} />);
    if (id === 'sessions') return wrap(<SessionDialog leaving={leaving} onExited={onExited} />);
    return null;
  };

  return <>{DIALOG_IDS.map(render)}</>;
}
