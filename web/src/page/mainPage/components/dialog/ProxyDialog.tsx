/**
 * 网络线路弹窗
 *
 * 职责：选择自动、直连或手动线路并应用。
 * 边界：不持久化，线路只在本次运行生效。
 */
import { useState, type ReactNode } from 'react';
import type { ProxyPayload } from '../../../../types/protocol';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { Modal } from './Modal';

/** 线路模式候选 */
const MODES: { value: ProxyPayload['mode']; label: string }[] = [
  { value: 'auto', label: '自动发现' },
  { value: 'direct', label: '直连' },
  { value: 'manual', label: '手动指定' },
];

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 网络线路弹窗 */
export function ProxyDialog(): ReactNode {
  const actions = useActions();
  const currentMode = useAppSelector(state => state.stream.proxyMode);
  const currentAddress = useAppSelector(state => state.stream.proxyAddress);
  const [mode, setMode] = useState<ProxyPayload['mode']>(currentMode);
  const [url, setUrl] = useState(currentAddress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    const address = url.trim();
    if (mode === 'manual' && address === '') return;
    setBusy(true);
    setError(null);
    try {
      await actions.applyProxy(mode, mode === 'manual' ? address : undefined);
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="网络线路"
      eyebrow="只影响本次运行，不写入磁盘；切换会立刻作用于模型与 Bangumi 请求。"
      onClose={actions.closePane}
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={actions.closePane}>取消</button>
          <button
            type="button"
            className="dlgBtn dlgBtnPrimary"
            disabled={busy || (mode === 'manual' && url.trim() === '')}
            onClick={() => void submit()}
          >
            应用
          </button>
        </>
      )}
    >
      <div className="dlgChoices" role="radiogroup" aria-label="线路">
        {MODES.map(option => (
          <label key={option.value} className="dlgChoice">
            <input
              type="radio"
              name="proxy-mode"
              value={option.value}
              checked={mode === option.value}
              onChange={() => { setMode(option.value); setError(null); }}
            />
            {option.label}
          </label>
        ))}
      </div>

      <div className="dlgField">
        <label htmlFor="proxy-url">代理地址</label>
        <input
          id="proxy-url"
          name="proxy-url"
          className="dlgInput"
          type="text"
          value={url}
          disabled={mode !== 'manual'}
          autoComplete="off"
          spellCheck={false}
          placeholder="http://127.0.0.1:7890"
          onChange={event => setUrl(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } }}
        />
      </div>

      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
