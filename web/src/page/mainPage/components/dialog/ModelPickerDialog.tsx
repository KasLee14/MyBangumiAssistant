/**
 * 模型选择弹窗
 *
 * 职责：从可用模型里挑一个并提交切换。
 * 边界：不写入密钥，密钥在模型配置弹窗。
 */
import { Button, Select, type Option } from '@noir/ui';
import { useEffect, useId, useState, type ReactNode } from 'react';

import { selectModels, useActions, useAppSelector } from '../../../../store';
import type { ModelOptionView } from '../../../../types/protocol';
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
  const labelId = useId();

  const hasModels = models.length > 0;
  useEffect(() => {
    if (!hasModels) return;
    void actions.refreshCatalog().catch(() => {
      /* 自动检查失败不打断选择 */
    });
  }, [actions, hasModels]);

  const current = models.find(candidate => keyOf(candidate) === selected) ?? models[0];
  const { provider = '', model = '' } = current ?? {};
  const canSubmit = !busy && provider !== '' && model !== '';
  const options: Option[] = models.map(candidate => ({
    value: keyOf(candidate),
    label: `${candidate.model} · ${candidate.provider}`
  }));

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
      onClose={actions.closePane}
      footer={
        <div className="dlgActions dlgActionsEnd">
          <Button
            type="button"
            variant="primary"
            disabled={!canSubmit}
            onClick={() => void apply()}
          >
            {busy ? '应用中…' : '应用'}
          </Button>
        </div>
      }
    >
      {models.length === 0 ? (
        <p className="dlgHint">宿主没有报告可用模型，请先在「模型配置」里填入提供方密钥。</p>
      ) : (
        <div className="dlgFields">
          <div className="dlgField">
            {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- 关联走 aria-labelledby */}
            <label id={labelId}>模型</label>
            <Select
              options={options}
              value={current ? keyOf(current) : ''}
              aria-labelledby={labelId}
              onValueChange={next => {
                setSelected(next);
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
