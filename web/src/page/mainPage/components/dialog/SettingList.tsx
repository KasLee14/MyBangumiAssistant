/**
 * 设置卡片列表
 *
 * 职责：一组同款卡片，每张带标题与行尾动作或开关。
 * 边界：不读状态不跳转，动作由调用方传入。
 */
import type { ReactNode } from 'react';

import './SettingList.css';

/** 设置卡片分组 */
export function SettingList({ children }: { children: ReactNode }): ReactNode {
  return <div className="settingList">{children}</div>;
}

/** 可点卡片入参 */
export interface SettingRowProps {
  /** 24×24 的线性图标 */
  icon: ReactNode;
  /** 卡片标题 */
  name: string;
  /** 未就绪时置灰不可点 */
  disabled?: boolean;
  /** 点卡动作 */
  onSelect(): void;
}

/** 单张可点设置卡 */
export function SettingRow({ icon, name, disabled = false, onSelect }: SettingRowProps): ReactNode {
  return (
    <button type="button" className="settingCard" onClick={onSelect} disabled={disabled}>
      <span className="settingCardIcon" aria-hidden="true">
        {icon}
      </span>
      <span className="settingCardName">{name}</span>
      <span className="settingCardChevron" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </span>
    </button>
  );
}

/** 开关卡片入参 */
export interface SettingToggleProps {
  /** 卡片标题 */
  name: string;
  /** 一句话说明 */
  description: string;
  /** 当前是否开启 */
  checked: boolean;
  /** 切换动作 */
  onToggle(): void;
}

/** 单张开关设置卡 */
export function SettingToggle({
  name,
  description,
  checked,
  onToggle
}: SettingToggleProps): ReactNode {
  return (
    <div className="settingCard settingToggle">
      <span className="settingToggleText">
        <span className="settingCardName">{name}</span>
        <span key={description} className="settingToggleDesc">
          {description}
        </span>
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
