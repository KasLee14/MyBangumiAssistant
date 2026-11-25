/**
 * 设置弹窗的四格卡
 *
 * 职责：三列网格里排四张可点卡片，高卡跨两行。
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
