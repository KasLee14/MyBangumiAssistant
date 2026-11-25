/**
 * 登录凭据弹窗
 *
 * 职责：按宿主请求收集邮箱与密码并回复。
 * 边界：不主动发起登录，请求由宿主下发。
 */
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { LoginInputPayload } from '../../../../types/protocol';
import { useActions } from '../../../../store/hooks';
import { Modal } from './Modal';

/** 登录凭据弹窗 */
export function LoginDialog({ prompt, leaving = false, onExited }: { prompt?: { id: number } | undefined; leaving?: boolean; onExited?(): void }): ReactNode {
  const actions = useActions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setEmail(''); setPassword(''); setError(null); }, [prompt?.id]);

  if (!prompt && !leaving) return null;

  const send = (body: LoginInputPayload, done: string): void => {
    if (busy) return;
    setBusy(true);
    setError(null);
    void actions.answerLoginInput(body, done)
      .then(() => { setEmail(''); setPassword(''); })
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : '请求失败。'))
      .finally(() => setBusy(false));
  };

  const submit = (): void => {
    if (!prompt || !email.trim() || !password) return;
    send({ id: prompt.id, email: email.trim(), password }, '登录凭据已提交。');
  };
  const cancel = (): void => {
    if (!prompt) return;
    send({ id: prompt.id, cancelled: true }, '已取消登录输入。');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') { event.preventDefault(); submit(); }
  };

  return (
    <Modal
      eyebrow="经 /bangumi-login 提交；凭据不经聊天、模型或会话条目。"
      title="输入邮箱与密码"
      onClose={cancel}
      leaving={leaving}
      onExited={onExited}
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={cancel}>取消</button>
          <button
            type="button"
            className="dlgBtn dlgBtnPrimary"
            disabled={busy || !email.trim() || !password}
            onClick={submit}
          >
            提交
          </button>
        </>
      )}
    >
      <div className="dlgFields">
        <div className="dlgField">
          <label htmlFor="login-email">邮箱</label>
          <input
            id="login-email"
            className="dlgInput"
            type="email"
            value={email}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            placeholder="name@example.com"
            onChange={event => setEmail(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="dlgField">
          <label htmlFor="login-password">密码</label>
          <input
            id="login-password"
            className="dlgInput"
            type="password"
            value={password}
            autoComplete="off"
            spellCheck={false}
            placeholder="密码不会显示或保存"
            onChange={event => setPassword(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>
      <p className="dlgHint">提交后宿主会打开默认浏览器完成人机验证，通过后才会向 Bangumi 提交凭据。</p>
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
