/**
 * 退出登录弹窗
 *
 * 职责：确认后清除本应用保存的登录会话。
 * 边界：不动 Bangumi 网站上的登录状态。
 */
import { useState, type ReactNode } from 'react';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { Modal } from './Modal';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 退出登录确认弹窗 */
export function BangumiLogoutDialog(): ReactNode {
  const actions = useActions();
  const username = useAppSelector(state => state.stream.loginUsername);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scope = `将清除本应用保存的 Bangumi 登录会话${username ? `（${username}）` : ''}，不影响 Bangumi 网站上的登录状态。`;

  const submit = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await actions.bangumiLogout();
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={scope}
      title="退出登录"
      onClose={actions.closePane}
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={actions.closePane}>取消</button>
          <button type="button" className="dlgBtn dlgBtnPrimary" disabled={busy} onClick={() => void submit()}>
            退出登录
          </button>
        </>
      )}
    >
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
