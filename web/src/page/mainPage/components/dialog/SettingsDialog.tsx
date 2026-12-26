/**
 * 设置弹窗
 *
 * 职责：以一组卡片承载模型配置、模型选择与追问开关。
 * 边界：不含子屏内容，子屏各自成弹窗。
 */
import { SettingList } from '@noir/ui';
import type { ReactNode } from 'react';

import {
  selectCredentialProvider,
  selectLastSettingsPane,
  selectModels,
  selectSettingsPane,
  selectSuggestEnabled,
  useActions,
  useAppSelector
} from '../../../../store';
import { CustomProviderDialog } from './CustomProviderDialog';
import { DownloadSettingsDialog } from './DownloadSettingsDialog';
import { Modal } from './Modal';
import { ModelDialog } from './ModelDialog';
import { ModelPickerDialog } from './ModelPickerDialog';
import { ProfileDialog } from './ProfileDialog';

/** 设置弹窗 */
export function SettingsDialog({ leaving }: { leaving: boolean }): ReactNode {
  const actions = useActions();
  const pane = useAppSelector(leaving ? selectLastSettingsPane : selectSettingsPane);
  const models = useAppSelector(selectModels);
  const credentialProvider = useAppSelector(selectCredentialProvider);
  const suggestEnabled = useAppSelector(selectSuggestEnabled);

  const modelsReady = models.length > 0;
  const activePane = pane === 'model' && !modelsReady ? null : pane;

  if (activePane === 'credential') return <ModelDialog />;
  if (activePane === 'model') return <ModelPickerDialog />;
  if (activePane === 'custom') return <CustomProviderDialog />;
  if (activePane === 'profile') return <ProfileDialog />;
  if (activePane === 'download') return <DownloadSettingsDialog />;

  return (
    <Modal title="设置" wide onClose={actions.closeSettings}>
      <SettingList
        items={[
          { type: 'action', key: 'credential', label: '模型配置', icon: 'settings' },
          { type: 'action', key: 'model', label: '模型选择', icon: 'monitor' },
          { type: 'action', key: 'profile', label: '我的 Bangumi 账号', icon: 'user' },
          { type: 'action', key: 'download', label: '下载设置', icon: 'download' },
          {
            type: 'switch',
            key: 'suggest',
            label: '回答后推荐追问',
            checked: suggestEnabled,
            description: suggestEnabled
              ? '每轮回答结束推荐 0–3 个可继续追问的方向'
              : '已关闭；不会为推荐消耗模型额度'
          }
        ]}
        onSelect={key => {
          if (key === 'credential') actions.openCredentialPane(credentialProvider);
          else if (key === 'download') void actions.openSettings('download');
          else if (key === 'model' && !modelsReady) actions.notice('请先完成模型配置');
          else if (key === 'model' || key === 'profile') actions.switchPane(key);
        }}
        onToggle={() => actions.toggleSuggest()}
      />
    </Modal>
  );
}
