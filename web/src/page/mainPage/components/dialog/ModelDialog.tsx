/**
 * 模型配置弹窗
 *
 * 职责：为提供方填入或清除 API Key。
 * 边界：不切换模型，切换在模型选择弹窗。
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ProviderOptionView } from '../../../../types/protocol';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { selectCanPersistCredentials, selectCredentialProvider, selectProviders } from '../../../../store/selectors';
import { AUTH_LABEL } from '../../utils/credentialLabel';
import { Modal } from './Modal';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 提供方描述 */
const providerText = (provider: ProviderOptionView): string =>
  `${provider.label} · ${AUTH_LABEL[provider.authSource]} · ${provider.modelCount} 个模型`;

/** 凭据来源副标题 */
const AUTH_SUBTITLE: Record<ProviderOptionView['authSource'], string> = {
  stored: '已有保存在本机的密钥；重新填入会覆盖它。',
  runtime: '本次运行已填入密钥；重新填入会覆盖它。',
  environment: '的密钥来自环境变量；填入后会优先用这一份。',
  none: '还没有配置密钥；填入后会立刻更新可用模型。',
};

/** 提供方下拉入参 */
interface ProviderComboProps {
  /** 提供方列表 */
  providers: ProviderOptionView[];
  /** 当前提供方 id */
  value: string;
  /** 标签 id */
  labelId: string;
  /** 选择提供方 */
  onChange(id: string): void;
}

/** 提供方下拉 */
function ProviderCombo({ providers, value, labelId, onChange }: ProviderComboProps): ReactNode {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocus = useRef<number | null>(null);
  const uid = useId();
  const menuId = `${uid}-menu`;
  const selectedIndex = providers.findIndex(candidate => candidate.id === value);
  const current = providers[selectedIndex];

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !openRef.current) return;
      event.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent): void => {
      if (root.current && event.target instanceof Node && !root.current.contains(event.target)) setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const index = pendingFocus.current;
    pendingFocus.current = null;
    if (index !== null) options.current[index]?.focus();
  }, [open]);

  const openAt = (index: number): void => {
    pendingFocus.current = Math.max(0, Math.min(index, providers.length - 1));
    setOpen(true);
  };

  const pick = (id: string): void => {
    onChange(id);
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div className="dlgCombo" data-open={open} ref={root}>
      <button
        type="button"
        ref={trigger}
        className="dlgTrigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-labelledby={labelId}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          const fallback = event.key === 'ArrowDown' ? 0 : providers.length - 1;
          const index = selectedIndex >= 0 ? selectedIndex : fallback;
          if (open) options.current[index]?.focus();
          else openAt(index);
        }}
      >
        {current ? providerText(current) : value}
        <span className="dlgCaret" aria-hidden="true">▾</span>
      </button>
      <div className="dlgMenu" id={menuId} role="listbox" aria-labelledby={labelId}>
        {providers.map((candidate, index) => (
          <button
            key={candidate.id}
            type="button"
            role="option"
            className="dlgOption"
            aria-selected={candidate.id === value}
            ref={element => { options.current[index] = element; }}
            onClick={() => pick(candidate.id)}
            onKeyDown={event => {
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              options.current[Math.max(0, Math.min(index + step, providers.length - 1))]?.focus();
            }}
          >
            {providerText(candidate)}
            {candidate.id === value ? <span aria-hidden="true">✓</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 模型配置弹窗 */
export function ModelDialog(): ReactNode {
  const actions = useActions();
  const providers = useAppSelector(selectProviders);
  const canPersist = useAppSelector(selectCanPersistCredentials);
  const initialProvider = useAppSelector(selectCredentialProvider);

  const [provider, setProvider] = useState(() => initialProvider || providers[0]?.id || '');
  const [key, setKey] = useState('');
  const [persist, setPersist] = useState(canPersist);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providerLabelId = useId();

  const trimmedKey = key.trim();
  const canSubmit = !busy && provider !== '' && trimmedKey !== '';
  const active = providers.find(candidate => candidate.id === provider);
  const canClear = !busy && active?.authSource === 'stored';
  const subtitle = providers.length === 0
    ? '宿主没有报告可配置的模型提供方，无法在这里填入密钥。'
    : active === undefined
      ? '填入密钥后会立刻更新可用模型。'
      : `${active.label} ${AUTH_SUBTITLE[active.authSource]}`;

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await actions.applyCredential(provider, trimmedKey, persist);
      setKey('');
      await actions.loadCatalog().catch(() => { /* 行内值可能略旧 */ });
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
      await actions.loadCatalog().catch(() => { /* 同上 */ });
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  const confirmActions = (
    <>
      <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={actions.closePane}>取消</button>
      <button type="button" className="dlgBtn dlgBtnPrimary" disabled={!canSubmit} onClick={() => void apply()}>
        应用
      </button>
    </>
  );

  return (
    <Modal
      title="模型配置"
      eyebrow={subtitle}
      onClose={actions.closePane}
      footer={(
        <>
          {canClear ? (
            <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={() => void clear()}>
              清除已保存的密钥
            </button>
          ) : null}
          {canClear ? <div className="dlgActions dlgActionsEnd">{confirmActions}</div> : confirmActions}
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
        <>
          <div className="dlgFields">
            <div className="dlgField">
              {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- 关联走 aria-labelledby */}
              <label id={providerLabelId}>提供方</label>
              <ProviderCombo
                providers={providers}
                value={provider}
                labelId={providerLabelId}
                onChange={id => { setProvider(id); setError(null); }}
              />
            </div>
            <div className="dlgField">
              <label htmlFor="model-key">API Key</label>
              <input
                id="model-key"
                name="api-key"
                className="dlgInput"
                type="password"
                value={key}
                autoComplete="off"
                spellCheck={false}
                placeholder="粘贴该提供方的 API Key"
                onChange={event => { setKey(event.target.value); setError(null); }}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void apply(); } }}
              />
            </div>
          </div>
          {canPersist ? (
            <label className="dlgCheck">
              <input
                type="checkbox"
                name="persist-credential"
                checked={persist}
                onChange={event => { setPersist(event.target.checked); setError(null); }}
              />
              保存到本机（重启后仍生效）
            </label>
          ) : null}
          {active?.authSource === 'stored' ? (
            <p className="dlgHint">
              也可以用「清除已保存的密钥」删掉本机保存的条目；环境变量与 models.json 内联密钥不受影响。
            </p>
          ) : null}
        </>
      )}
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
