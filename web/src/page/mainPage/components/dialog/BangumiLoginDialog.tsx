/**
 * Bangumi 登录弹窗
 *
 * 职责：收集邮箱与密码并显示登录进度。
 * 边界：不做人机验证，验证在系统浏览器里。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { Modal } from './Modal';

/** 登录弹窗 */
export function BangumiLoginDialog(): ReactNode {
  const actions = useActions();
  const busy = useAppSelector(state => state.stream.loginBusy);
  const status = useAppSelector(state => state.stream.loginStatus);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const pending = submitting || busy;
  const canSubmit = !pending && email.trim() !== '' && password !== '';

  const submit = async (): Promise<void> => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await actions.startBangumiLogin(email.trim(), password);
      if (!alive.current) return;
      actions.closePane();
    } catch (failure) {
      if (!alive.current) return;
      setPassword('');
      setError(failure instanceof Error ? failure.message : '登录失败。');
    } finally {
      if (alive.current) setSubmitting(false);
    }
  };

  const close = (): void => {
    if (pending) actions.cancelBangumiLogin();
    actions.closePane();
  };

  return (
    <Modal
      eyebrow="人机验证在默认浏览器里完成，这里只显示进度。"
      title="Bangumi 登录"
      onClose={close}
      footer={pending ? (
        <div className="dlgActions dlgActionsEnd">
          <button type="button" className="dlgBtn dlgBtnGhost" onClick={close}>取消</button>
        </div>
      ) : (
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" onClick={close}>取消</button>
          <button type="button" className="dlgBtn dlgBtnPrimary" disabled={!canSubmit} onClick={() => void submit()}>
            登录
          </button>
        </>
      )}
    >
      {pending ? (
        <div className="dlgStatus" data-configured>
          <span className="dlgDot" />
          {status || '正在登录…'}
        </div>
      ) : (
        <>
          <div className="dlgFields">
            <div className="dlgField">
              <label htmlFor="bangumi-email">邮箱</label>
              <input
                id="bangumi-email"
                className="dlgInput"
                type="email"
                value={email}
                autoFocus
                autoComplete="off"
                spellCheck={false}
                placeholder="name@example.com"
                onChange={event => setEmail(event.target.value)}
              />
            </div>
            <div className="dlgField">
              <label htmlFor="bangumi-password">密码</label>
              <input
                id="bangumi-password"
                className="dlgInput"
                type="password"
                value={password}
                autoComplete="off"
                spellCheck={false}
                placeholder="密码不会显示或保存"
                onChange={event => setPassword(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } }}
              />
            </div>
          </div>
          <p className="dlgHint">凭据不经聊天、模型或会话条目。</p>
          {error ? <p className="modalError">{error}</p> : null}
        </>
      )}
    </Modal>
  );
}
