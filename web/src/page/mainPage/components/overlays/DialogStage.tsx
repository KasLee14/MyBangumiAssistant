/**
 * 浮层挂载点
 *
 * 职责：承载设置与评估用例两个弹窗，并管理各自的进退场。
 * 边界：不渲染弹窗内容，内容由弹窗提供。
 */
import { useState, type ReactNode } from 'react';

import { selectEvalCaseId, selectSettingsOpen, useAppSelector } from '../../../../store';
import { DialogPresenceProvider } from '../dialog/Modal';
import { SettingsDialog } from '../dialog/SettingsDialog';
import { EvalCaseDialog } from '../eval/EvalCaseDialog';

/** 弹窗标识 */
type DialogId = 'settings' | 'evalCase';

/** 从未打开过的标记 */
const NEVER_OPENED: Record<string, true> = { settings: true, evalCase: true };

/** 浮层挂载点 */
export function DialogStage(): ReactNode {
  const settingsOpen = useAppSelector(selectSettingsOpen);
  const evalCaseId = useAppSelector(selectEvalCaseId);

  const activeId: DialogId | null = settingsOpen
    ? 'settings'
    : evalCaseId === null
      ? null
      : 'evalCase';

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
      <DialogPresenceProvider key={id} leaving={leaving} onExited={onExited}>
        {node}
      </DialogPresenceProvider>
    );
    if (id === 'settings') return wrap(<SettingsDialog leaving={leaving} onExited={onExited} />);
    return wrap(<EvalCaseDialog caseId={evalCaseId} leaving={leaving} onExited={onExited} />);
  };

  return (
    <>
      {render('settings')}
      {render('evalCase')}
    </>
  );
}
