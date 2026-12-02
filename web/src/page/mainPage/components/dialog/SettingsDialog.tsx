/**
 * 设置弹窗
 *
 * 职责：以两格总览承载模型配置、模型选择与追问开关。
 * 边界：不含子屏内容，子屏各自成弹窗。
 */
import type { ReactNode } from 'react';
import { useActions, useAppSelector } from '../../../../store/hooks';
import {
  selectCredentialProvider,
  selectLastSettingsPane,
  selectModels,
  selectProviders,
  selectSettingsPane,
  selectSuggestEnabled,
} from '../../../../store/selectors';
import { AUTH_LABEL } from '../../utils/credentialLabel';
import { SettingCard, SettingGrid, SettingToggle } from './SettingGrid';
import { Modal } from './Modal';
import { ModelDialog } from './ModelDialog';
import { ModelPickerDialog } from './ModelPickerDialog';

/** 图标公共属性 */
const ICON = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true } as const;

/** 模型配置图标 */
function ConfigIcon(): ReactNode {
  return <svg {...ICON}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M7 9h10M7 13h6" /></svg>;
}

/** 模型选择图标 */
function ModelIcon(): ReactNode {
  return <svg {...ICON}><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" /></svg>;
}

/** 设置弹窗 */
export function SettingsDialog({ leaving, onExited }: { leaving: boolean; onExited(): void }): ReactNode {
  const actions = useActions();
  const pane = useAppSelector(leaving ? selectLastSettingsPane : selectSettingsPane);
  const models = useAppSelector(selectModels);
  const providers = useAppSelector(selectProviders);
  const credentialProvider = useAppSelector(selectCredentialProvider);
  const modelLabel = useAppSelector(state => state.stream.modelLabel);
  const suggestEnabled = useAppSelector(selectSuggestEnabled);

  const modelsReady = models.length > 0;
  const activePane = pane === 'model' && !modelsReady ? null : pane;

  if (activePane === 'credential') return <ModelDialog />;
  if (activePane === 'model') return <ModelPickerDialog />;

  const provider = providers.find(candidate => candidate.id === credentialProvider) ?? null;
  const modelText = modelLabel && modelLabel !== 'unknown/unknown' ? modelLabel : '未选择模型';

  return (
    <Modal
      title="设置"
      wide
      eyebrow="模型选择会保存为本机默认，密钥可保存到本机。"
      onClose={actions.closeSettings}
      leaving={leaving}
      onExited={onExited}
    >
      <SettingGrid>
        <SettingCard
          tall
          bottom
          icon={<ConfigIcon />}
          name="模型配置"
          description={`${credentialProvider || '未选择提供方'}${provider ? ` · ${AUTH_LABEL[provider.authSource]}` : ''}`}
          cta="配置 →"
          onSelect={() => { actions.openCredentialPane(credentialProvider); }}
        />
        <SettingCard
          tall
          bottom
          icon={<ModelIcon />}
          name="模型选择"
          description={modelsReady ? modelText : '请先完成模型配置'}
          cta="切换 →"
          disabled={!modelsReady}
          onSelect={() => { actions.switchPane('model'); }}
        />
      </SettingGrid>
      <SettingToggle
        name="回答后推荐追问"
        description={suggestEnabled ? '每轮回答结束推荐 0–3 个可继续追问的方向' : '已关闭；不会为推荐消耗模型额度'}
        checked={suggestEnabled}
        onToggle={actions.toggleSuggest}
      />
    </Modal>
  );
}
