/**
 * 模型选择弹窗
 *
 * 职责：从可用模型里挑一个并提交切换。
 * 边界：不写入密钥，密钥在模型配置弹窗。
 */
import { useState, type ReactNode } from 'react';
import type { ModelOptionView } from '../../../../types/protocol';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { selectModels } from '../../../../store/selectors';
import { Modal } from './Modal';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 模型唯一键 */
const keyOf = (model: ModelOptionView): string => `${model.provider}\u0000${model.model}`;

/** 模型选择弹窗 */
export function ModelPickerDialog(): ReactNode {
  const actions = useActions();
  const models = useAppSelector(selectModels);
  const [selected, setSelected] = useState(() => {
    const active = models.find(model => model.current) ?? models[0];
    return active ? keyOf(active) : '';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [provider = '', model = ''] = selected.split('\u0000');
  const canSubmit = !busy && provider !== '' && model !== '';
  const currentModel = models.find(candidate => candidate.current)?.model ?? '';
  const subtitle = currentModel === ''
    ? '选择会保存为本机默认。'
    : `当前 ${currentModel}；选择会保存为本机默认。`;

  const apply = async (): Promise<void> => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await actions.pickModel(provider, model);
      actions.closePane();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="模型选择"
      eyebrow={subtitle}
      onClose={actions.closePane}
      footer={(
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled={busy} onClick={actions.closePane}>取消</button>
          <button type="button" className="dlgBtn dlgBtnPrimary" disabled={!canSubmit} onClick={() => void apply()}>
            使用
          </button>
        </>
      )}
    >
      {models.length === 0 ? (
        <p className="dlgHint">宿主没有报告可用模型，请先在「模型配置」里填入提供方密钥。</p>
      ) : (
        <div className="dlgList" role="listbox" aria-label="可用模型">
          {models.map(candidate => {
            const candidateKey = keyOf(candidate);
            return (
              <button
                key={candidateKey}
                type="button"
                role="option"
                className="dlgRow"
                aria-selected={candidateKey === selected}
                onClick={() => { setSelected(candidateKey); setError(null); }}
              >
                <span className="dlgRowMain">{candidate.model}</span>
                <span className="dlgRowMeta">
                  {candidate.current ? `${candidate.provider} · 当前` : candidate.provider}
                </span>
                {candidateKey === selected ? <span className="dlgRowMark" aria-hidden="true">✓</span> : null}
              </button>
            );
          })}
        </div>
      )}
      {error ? <p className="modalError">{error}</p> : null}
    </Modal>
  );
}
