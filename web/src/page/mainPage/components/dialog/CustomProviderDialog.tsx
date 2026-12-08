/**
 * 自定义提供方弹窗
 *
 * 职责：新增或编辑中转站的地址、密钥与模型名。
 * 边界：不切换模型，也不管理内置提供方。
 */
import { useEffect, useState, type ReactNode } from 'react';

import {
  selectCredentialProvider,
  selectProviders,
  useActions,
  useAppSelector
} from '../../../../store';
import { Modal } from './Modal';
import { SecretInput } from './SecretInput';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 自定义提供方弹窗 */
export function CustomProviderDialog(): ReactNode {
  const actions = useActions();
  const providers = useAppSelector(selectProviders);
  const credentialProvider = useAppSelector(selectCredentialProvider);
  const isCustom =
    providers.find(candidate => candidate.id === credentialProvider)?.custom === true;

  const [baseUrl, setBaseUrl] = useState('');
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isCustom) return;
    let cancelled = false;
    void actions
      .providerDetail(credentialProvider)
      .then(detail => {
        if (cancelled) return;
        setBaseUrl(detail.baseUrl);
        setKey(detail.key);
        setModel(detail.models[0] ?? '');
      })
      .catch(() => {
        /* 回填失败就按新增填写 */
      });
    return () => {
      cancelled = true;
    };
  }, [actions, credentialProvider, isCustom]);

  const canSubmit = !busy && baseUrl.trim() !== '' && key.trim() !== '' && model.trim() !== '';

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await actions.addCustomProvider({
        ...(isCustom ? { id: credentialProvider } : {}),
        baseUrl: baseUrl.trim(),
        models: [model.trim()],
        key: key.trim(),
        persist: true
      });
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  const clear = async (): Promise<void> => {
    if (!isCustom || busy) return;
    setBusy(true);
    setError(null);
    try {
      await actions.removeCustomProvider(credentialProvider);
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="自定义提供方"
      onClose={actions.closePane}
      footer={
        <div className="dlgActions dlgActionsEnd">
          {isCustom ? (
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
            应用
          </button>
        </div>
      }
    >
      <div className="dlgFields">
        <div className="dlgField">
          <label htmlFor="custom-base-url">Base URL</label>
          <input
            id="custom-base-url"
            className="dlgInput"
            type="url"
            value={baseUrl}
            spellCheck={false}
            placeholder="https://relay.example.com/v1"
            onChange={event => {
              setBaseUrl(event.target.value);
              setError(null);
            }}
          />
        </div>
        <div className="dlgField">
          <label htmlFor="custom-key">API Key</label>
          <SecretInput
            id="custom-key"
            value={key}
            placeholder="填写中转站的 API Key"
            onChange={next => {
              setKey(next);
              setError(null);
            }}
          />
        </div>
        <div className="dlgField">
          <label htmlFor="custom-model">模型名</label>
          <input
            id="custom-model"
            className="dlgInput"
            value={model}
            spellCheck={false}
            placeholder="例如：deepseek-v4-pro"
            onChange={event => {
              setModel(event.target.value);
              setError(null);
            }}
          />
        </div>
      </div>
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
