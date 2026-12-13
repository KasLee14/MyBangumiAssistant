/**
 * 设置弹窗
 *
 * 职责：以一组卡片承载模型配置、模型选择与追问开关。
 * 边界：不含子屏内容，子屏各自成弹窗。
 */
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
import { SettingList, SettingRow, SettingToggle } from './SettingList';

/** 图标公共属性 */
const ICON = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true
} as const;

/** 模型配置图标 */
function ConfigIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M7 9h10M7 13h6" />
    </svg>
  );
}

/** 模型选择图标：两层堆叠 */
function LayersIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}

/** 账号图标：人像轮廓 */
function UserIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

/** 下载图标：向下箭头与托盘 */
function DownloadIcon(): ReactNode {
  return (
    <svg {...ICON}>
      <path d="M12 3v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 17v3h16v-3" />
    </svg>
  );
}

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
      <SettingList>
        <SettingRow
          icon={<ConfigIcon />}
          name="模型配置"
          onSelect={() => {
            actions.openCredentialPane(credentialProvider);
          }}
        />
        <SettingRow
          icon={<LayersIcon />}
          name="模型选择"
          onSelect={() => {
            if (!modelsReady) {
              actions.notice('请先完成模型配置');
              return;
            }
            actions.switchPane('model');
          }}
        />
        <SettingRow
          icon={<UserIcon />}
          name="我的 Bangumi 账号"
          onSelect={() => {
            actions.switchPane('profile');
          }}
        />
        <SettingRow
          icon={<DownloadIcon />}
          name="下载设置"
          onSelect={() => {
            void actions.openSettings('download');
          }}
        />
      </SettingList>
      <SettingToggle
        name="回答后推荐追问"
        description={
          suggestEnabled
            ? '每轮回答结束推荐 0–3 个可继续追问的方向'
            : '已关闭；不会为推荐消耗模型额度'
        }
        checked={suggestEnabled}
        onToggle={actions.toggleSuggest}
      />
    </Modal>
  );
}
