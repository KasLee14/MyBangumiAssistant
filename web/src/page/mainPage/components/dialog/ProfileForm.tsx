/**
 * 本人账号表单
 *
 * 职责：填写、保存与清除本机保存的 Bangumi 用户名。
 * 边界：不联网校验，不读收藏。
 */
import { useEffect, useState, type ReactNode } from 'react';

import { useActions } from '../../../../store';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 组装用户主页地址 */
const profileUrl = (username: string): string =>
  `https://bgm.tv/user/${encodeURIComponent(username)}`;

/** 本人账号表单；保存或清除成功后调用 `onDone` */
export function ProfileForm({ onDone }: { onDone(): void }): ReactNode {
  const actions = useActions();
  const [username, setUsername] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void actions
      .loadProfile()
      .then(view => {
        if (cancelled) return;
        setSaved(view.username);
        setUsername(view.username ?? '');
      })
      .catch(() => {
        /* 回填失败仍可填写 */
      });
    return () => {
      cancelled = true;
    };
  }, [actions]);

  const trimmed = username.trim();
  const homeUser = trimmed !== '' ? trimmed : saved;
  const canSubmit = !busy && trimmed !== '';
  const canClear = !busy && saved !== null;

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const view = await actions.saveProfile(trimmed);
      setSaved(view.username);
      setUsername(view.username ?? '');
      onDone();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  const clear = async (): Promise<void> => {
    if (!canClear) return;
    setBusy(true);
    setError(null);
    try {
      const view = await actions.clearProfile();
      setSaved(view.username);
      setUsername('');
      onDone();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="dlgFields">
        <div className="dlgField">
          <label htmlFor="profile-username">Bangumi 用户名</label>
          <input
            id="profile-username"
            className="dlgInput"
            value={username}
            spellCheck={false}
            placeholder="例如：630841"
            onChange={event => {
              setUsername(event.target.value);
              setError(null);
            }}
          />
        </div>
      </div>
      <p className="dlgHint">
        填主页地址最后一段（bgm.tv/user/ 后面那个）。只读，不会改动你的收藏。
      </p>
      {error === null ? null : <p className="modalError">{error}</p>}
      <div className="dlgActions">
        {homeUser === null ? null : (
          <a
            className="dlgBtn dlgBtnGhost"
            href={profileUrl(homeUser)}
            target="_blank"
            rel="noreferrer"
          >
            打开主页
          </a>
        )}
        <div className="dlgActions dlgActionsEnd">
          {canClear ? (
            <button
              type="button"
              className="dlgBtn dlgBtnGhost"
              disabled={busy}
              onClick={() => void clear()}
            >
              清除
            </button>
          ) : null}
          <button
            type="button"
            className="dlgBtn dlgBtnPrimary"
            disabled={!canSubmit}
            onClick={() => void apply()}
          >
            {busy ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </>
  );
}
