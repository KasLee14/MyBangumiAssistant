/**
 * 历史会话弹窗
 *
 * 职责：列出历史会话并提交切换。
 * 边界：不读取会话内容，只切换会话。
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { selectSessions } from '../../../../store/selectors';
import { relativeTimeLabel } from '../../utils/relativeTime';
import { orderSessions } from '../../utils/orderSessions';
import { Modal } from './Modal';

/** 历史会话弹窗 */
export function SessionDialog({ leaving, onExited }: { leaving: boolean; onExited(): void }): ReactNode {
  const actions = useActions();
  const sessions = useAppSelector(selectSessions);
  const sessionId = useAppSelector(state => state.stream.sessionId);
  const visible = useMemo(
    () => orderSessions(sessions.filter(session => session.blank !== true)),
    [sessions],
  );
  const [selected, setSelected] = useState(() => (visible.some(session => session.id === sessionId) ? sessionId : ''));
  const now = Date.now();
  const chosen = visible.find(session => session.id === selected);

  const switchTo = (): void => {
    if (chosen) actions.pickSession(chosen);
  };

  return (
    <Modal
      title="历史会话"
      eyebrow="切换后当前会话的草稿会保留。"
      onClose={actions.closeSessions}
      leaving={leaving}
      onExited={onExited}
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" onClick={actions.closeSessions}>取消</button>
          <button type="button" className="dlgBtn dlgBtnPrimary" disabled={!chosen} onClick={switchTo}>切换</button>
        </>
      )}
    >
      {visible.length === 0 ? (
        <p className="dlgHint">当前工作目录还没有历史会话。</p>
      ) : (
        <div className="dlgList" role="listbox" aria-label="会话">
          {visible.map(session => (
            <button
              key={session.id}
              type="button"
              role="option"
              className="dlgRow"
              aria-selected={session.id === selected}
              title={session.name || '新会话'}
              onClick={() => setSelected(session.id)}
            >
              <span className="dlgRowMain">{session.name || '新会话'}</span>
              <span className="dlgRowMeta">
                {session.awaitingConfirmation ? '待确认' : session.busy ? '运行中'
                  : session.id === sessionId ? '当前' : relativeTimeLabel(session.modified, now)}
              </span>
              {session.id === selected ? <span className="dlgRowMark" aria-hidden="true">✓</span> : null}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
