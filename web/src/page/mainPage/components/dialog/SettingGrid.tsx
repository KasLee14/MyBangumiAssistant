/**
 * 设置弹窗的卡片网格
 *
 * 职责：两列网格里排可点卡片，高卡跨两行。
 * 边界：不读状态不跳转，动作由调用方传入。
 */
import type { ReactNode } from 'react';
import './SettingGrid.css';

/** 四格容器 */
export function SettingGrid({ children }: { children: ReactNode }): ReactNode {
  return <div className="settingGrid">{children}</div>;
}

/** 卡片入参 */
export interface SettingCardProps {
  /** 24×24 的线性图标 */
  icon: ReactNode;
  /** 卡片标题 */
  name: string;
  /** 当前取值的一句话 */
  description: string;
  /** 悬停时浮出的动作文案 */
  cta: string;
  /** 跨两行的高卡 */
  tall?: boolean;
  /** 内容贴底 */
  bottom?: boolean;
  /** 未就绪时置灰不可点 */
  disabled?: boolean;
  /** 点卡动作 */
  onSelect(): void;
}

/** 单张设置卡 */
export function SettingCard({
  icon,
  name,
  description,
  cta,
  tall = false,
  bottom = false,
  disabled = false,
  onSelect,
}: SettingCardProps): ReactNode {
  const className = [
    'settingCard',
    ...(tall ? ['settingCardTall'] : []),
    ...(bottom ? ['settingCardBottom'] : []),
  ].join(' ');

  return (
    <button type="button" className={className} onClick={onSelect} disabled={disabled} title={description}>
      <span className="settingBody">
        <span className="settingIcon" aria-hidden="true">{icon}</span>
        <span className="settingName">{name}</span>
        <span className="settingDesc">{description}</span>
      </span>
      <span className="settingCta" aria-hidden="true">{cta}</span>
      <span className="settingVeil" aria-hidden="true" />
    </button>
  );
}

/** 开关行入参 */
export interface SettingToggleProps {
  /** 行标题 */
  name: string;
  /** 一句话说明 */
  description: string;
  /** 当前是否开启 */
  checked: boolean;
  /** 切换动作 */
  onToggle(): void;
}

/** 设置开关行 */
export function SettingToggle({ name, description, checked, onToggle }: SettingToggleProps): ReactNode {
  return (
    <div className="settingToggle">
      <span className="settingToggleText">
        <span className="settingToggleName">{name}</span>
        <span className="settingToggleDesc">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={name}
        className="settingSwitch"
        data-on={checked}
        onClick={onToggle}
      >
        <span className="settingSwitchKnob" aria-hidden="true" />
      </button>
    </div>
  );
}
