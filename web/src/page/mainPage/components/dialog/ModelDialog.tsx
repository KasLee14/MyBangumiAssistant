/**
 * 模型配置弹窗
 *
 * 职责：为提供方填入或清除 API Key，并回填本机已保存的值。
 * 边界：不切换模型，切换在模型选择弹窗。
 */
import { useEffect, useId, useState, type ReactNode } from 'react';

import {
  selectCredentialProvider,
  selectProviders,
  useActions,
  useAppSelector
} from '../../../../store';
import { Combo, type ComboOption } from './Combo';
import { Modal } from './Modal';
import { SecretInput } from './SecretInput';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 模型配置弹窗 */
export function ModelDialog(): ReactNode {
  const actions = useActions();
  const providers = useAppSelector(selectProviders);
  const initialProvider = useAppSelector(selectCredentialProvider);

  const [provider, setProvider] = useState(() =>
    initialProvider === '' ? (providers[0]?.id ?? '') : initialProvider
  );
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providerLabelId = useId();

  const trimmedKey = key.trim();
  const canSubmit = !busy && provider !== '' && trimmedKey !== '';
  const active = providers.find(candidate => candidate.id === provider);
  const canClear = !busy && active?.authSource === 'stored';
  const authSource = active?.authSource ?? 'none';
  const options: ComboOption[] = providers.map(item => ({ value: item.id, label: item.label }));

  useEffect(() => {
    let cancelled = false;
    setKey('');
    if (authSource !== 'stored') return;
    void actions
      .providerDetail(provider)
      .then(detail => {
        if (!cancelled) setKey(detail.key);
      })
      .catch(() => {
        /* 回填失败不阻塞填写 */
      });
    return () => {
      cancelled = true;
    };
  }, [actions, provider, authSource]);

  useEffect(() => {
    if (provider !== '') return;
    const fallback = providers.find(candidate => candidate.current) ?? providers[0];
    if (fallback === undefined) return;
    setProvider(fallback.id);
    actions.selectCredentialProvider(fallback.id);
  }, [actions, provider, providers]);

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await actions.applyCredential(provider, trimmedKey, true);
      setKey('');
      await Promise.all([actions.loadModels(), actions.loadProviders()]).catch(() => {
        /* 行内值可能略旧 */
      });
      actions.closePane();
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
      await actions.clearCredential(provider);
      setKey('');
      await Promise.all([actions.loadModels(), actions.loadProviders()]).catch(() => {
        /* 同上 */
      });
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  const retry = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await Promise.all([actions.loadModels(), actions.loadProviders()]);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="模型配置"
      onClose={actions.closePane}
      footer={
        <>
          <button
            type="button"
            className="dlgBtn dlgBtnGhost"
            disabled={busy}
            onClick={() => actions.switchPane('custom')}
          >
            自定义
          </button>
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
              应用
            </button>
          </div>
        </>
      }
    >
      {providers.length === 0 ? (
        <div className="dlgEmpty">
          <p className="dlgHint">没有读到任何提供方，可能是宿主未连接或模型目录加载失败。</p>
          <button
            type="button"
            className="dlgBtn dlgBtnGhost"
            disabled={busy}
            onClick={() => void retry()}
          >
            {busy ? '读取中…' : '重新读取'}
          </button>
        </div>
      ) : (
        <div className="dlgFields">
          <div className="dlgField">
            {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- 关联走 aria-labelledby */}
            <label id={providerLabelId}>提供方</label>
            <Combo
              options={options}
              value={provider}
              labelId={providerLabelId}
              onChange={id => {
                setProvider(id);
                actions.selectCredentialProvider(id);
                setError(null);
              }}
            />
          </div>
          <div className="dlgField">
            <label htmlFor="model-key">API Key</label>
            <SecretInput
              id="model-key"
              value={key}
              placeholder="填写该提供方的 API Key"
              onChange={next => {
                setKey(next);
                setError(null);
              }}
            />
          </div>
        </div>
      )}
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
