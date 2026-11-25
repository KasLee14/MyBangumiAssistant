/**
 * 设置弹窗
 *
 * 职责：以四格总览承载配置、模型、线路与登录。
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
} from '../../../../store/selectors';
import { AUTH_LABEL } from '../../utils/credentialLabel';
import { BentoCard, BentoGrid } from '../../../../components/motion/vendor/BentoGrid';
import { BangumiLoginDialog } from './BangumiLoginDialog';
import { BangumiLogoutDialog } from './BangumiLogoutDialog';
import { Modal } from './Modal';
import { ModelDialog } from './ModelDialog';
import { ModelPickerDialog } from './ModelPickerDialog';
import { ProxyDialog } from './ProxyDialog';

/** 线路模式文案 */
const PROXY_MODE_LABEL: Record<'auto' | 'direct' | 'manual', string> = {
  auto: '自动发现',
  direct: '直连',
  manual: '手动指定',
};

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

/** 代理端口图标 */
function ProxyIcon(): ReactNode {
  return <svg {...ICON}><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4v16" /></svg>;
}

/** 登录状态图标 */
function AccountIcon(): ReactNode {
  return <svg {...ICON}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>;
}

/** 设置弹窗 */
export function SettingsDialog({ leaving, onExited }: { leaving: boolean; onExited(): void }): ReactNode {
  const actions = useActions();
  const pane = useAppSelector(leaving ? selectLastSettingsPane : selectSettingsPane);
  const models = useAppSelector(selectModels);
  const providers = useAppSelector(selectProviders);
  const credentialProvider = useAppSelector(selectCredentialProvider);
  const modelLabel = useAppSelector(state => state.stream.modelLabel);
  const proxyMode = useAppSelector(state => state.stream.proxyMode);
  const proxyAddress = useAppSelector(state => state.stream.proxyAddress);
  const loginUsername = useAppSelector(state => state.stream.loginUsername);
  const loginState = useAppSelector(state => state.stream.loginState);

  const modelsReady = models.length > 0;
  const activePane = pane === 'model' && !modelsReady ? null : pane;

  if (activePane === 'credential') return <ModelDialog />;
  if (activePane === 'model') return <ModelPickerDialog />;
  if (activePane === 'proxy') return <ProxyDialog />;
  if (activePane === 'login') return <BangumiLoginDialog />;
  if (activePane === 'logout') return <BangumiLogoutDialog />;

  const provider = providers.find(candidate => candidate.id === credentialProvider) ?? null;
  const modelText = modelLabel && modelLabel !== 'unknown/unknown' ? modelLabel : '未选择模型';
  const signedIn = loginState === 'signed-in' && loginUsername !== '';

  return (
    <Modal
      title="设置"
      wide
      eyebrow="模型选择会保存为本机默认，密钥可保存到本机；线路只影响本次运行。"
      onClose={actions.closeSettings}
      leaving={leaving}
      onExited={onExited}
    >
      <BentoGrid>
        <BentoCard
          tall
          bottom
          icon={<ConfigIcon />}
          name="模型配置"
          description={`${credentialProvider || '未选择提供方'}${provider ? ` · ${AUTH_LABEL[provider.authSource]}` : ''}`}
          cta="配置 →"
          onSelect={() => { actions.openCredentialPane(credentialProvider); }}
        />
        <BentoCard
          tall
          bottom
          icon={<ModelIcon />}
          name="模型选择"
          description={modelsReady ? modelText : '请先完成模型配置'}
          cta="切换 →"
          disabled={!modelsReady}
          onSelect={() => { actions.switchPane('model'); }}
        />
        <BentoCard
          icon={<ProxyIcon />}
          name="代理端口"
          description={`${PROXY_MODE_LABEL[proxyMode]} · ${proxyAddress || '直连'}`}
          cta="修改 →"
          onSelect={() => { actions.switchPane('proxy'); }}
        />
        <BentoCard
          icon={<AccountIcon />}
          name="登录状态"
          description={signedIn ? loginUsername : '未登录'}
          cta={signedIn ? '退出登录 →' : '登录 →'}
          onSelect={() => { actions.switchPane(signedIn ? 'logout' : 'login'); }}
        />
      </BentoGrid>
    </Modal>
  );
}
