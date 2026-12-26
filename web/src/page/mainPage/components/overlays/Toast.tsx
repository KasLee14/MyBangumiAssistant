/**
 * 提示条
 *
 * 职责：显示一次性提示、撤销入口并在数秒后清除。
 * 边界：不产生提示，提示来自 store。
 */
import { Button, Toast as NoticeToast } from '@noir/ui';
import { useEffect, type ReactNode } from 'react';

import { selectNotice, useActions, useAppSelector } from '../../../../store';

/** 普通提示停留时长 */
const NOTICE_MS = 4000;
/** 带撤销入口的提示停留时长 */
const ACTION_MS = 5800;

/** 提示条 */
export function Toast(): ReactNode {
  const actions = useActions();
  const notice = useAppSelector(selectNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      actions.dismissNotice,
      notice.action === undefined ? NOTICE_MS : ACTION_MS
    );
    return () => window.clearTimeout(timer);
  }, [notice, actions]);
  if (!notice) return null;
  return (
    <NoticeToast key={notice.text} open onClose={actions.dismissNotice} duration={0}>
      <span className="appToastText">{notice.text}</span>
      {notice.action && (
        <Button variant="ghost" onClick={() => actions.undoNotice()}>
          {notice.action.label}
        </Button>
      )}
    </NoticeToast>
  );
}
