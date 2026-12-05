/**
 * 模型配置弹窗
 *
 * 职责：为提供方填入或清除 API Key，并回填本机已保存的值。
 * 边界：不切换模型，切换在模型选择弹窗。
 */
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useActions, useAppSelector } from '../../../../store';
import { selectCredentialProvider, selectProviders } from '../../../../store';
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

  const [provider, setProvider] = useState(() => initialProvider || providers[0]?.id || '');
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
    void actions.providerDetail(provider)
      .then(detail => { if (!cancelled) setKey(detail.key); })
      .catch(() => { /* 回填失败不阻塞填写 */ });
    return () => { cancelled = true; };
  }, [actions, provider, authSource]);

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await actions.applyCredential(provider, trimmedKey, true);
      setKey('');
      await Promise.all([actions.loadModels(), actions.loadProviders()]).catch(() => { /* 行内值可能略旧 */ });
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
      await Promise.all([actions.loadModels(), actions.loadProviders()]).catch(() => { /* 同上 */ });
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
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={() => actions.switchPane('custom')}>
            自定义
          </button>
          <div className="dlgActions dlgActionsEnd">
            {canClear ? (
              <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={() => void clear()}>
                清除
              </button>
            ) : null}
            <button type="button" className="dlgBtn dlgBtnPrimary" disabled={!canSubmit} onClick={() => void apply()}>
              应用
            </button>
          </div>
        </>
      )}
    >
      {providers.length === 0 ? (
        <ol className="modalSteps">
          <li>检查数据目录里的 <code>pi/models.json</code> 是否存在且格式正确。</li>
          <li>确认已运行项目初始化（<code>node bootstrap-pi.mjs</code>），Pi 以 npm 包形式随宿主依赖安装。</li>
          <li>重启 <code>npm start -- web</code> 后回到这里。</li>
        </ol>
      ) : (
        <div className="dlgFields">
          <div className="dlgField">
            {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- 关联走 aria-labelledby */}
            <label id={providerLabelId}>提供方</label>
            <Combo
              options={options}
              value={provider}
              labelId={providerLabelId}
              onChange={id => { setProvider(id); actions.selectCredentialProvider(id); setError(null); }}
            />
          </div>
          <div className="dlgField">
            <label htmlFor="model-key">API Key</label>
            <SecretInput
              id="model-key"
              value={key}
              placeholder="填写该提供方的 API Key"
              onChange={next => { setKey(next); setError(null); }}
            />
          </div>
        </div>
      )}
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
