/**
 * 密钥输入框
 *
 * 职责：带显示切换的密码输入。
 * 边界：不校验取值，回填与提交由调用方负责。
 */
import { useState, type ReactNode } from 'react';

/** 图标公共属性 */
const ICON = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true
} as const;

/** 密钥输入框入参 */
export interface SecretInputProps {
  /** 输入框 id，供 label 关联 */
  id: string;
  /** 当前值 */
  value: string;
  /** 占位文案 */
  placeholder: string;
  /** 变更回调 */
  onChange(value: string): void;
}

/** 带显示切换的密钥输入框 */
export function SecretInput({ id, value, placeholder, onChange }: SecretInputProps): ReactNode {
  const [visible, setVisible] = useState(false);
  return (
    <div className="dlgSecret">
      <input
        id={id}
        className="dlgInput dlgSecretInput"
        type={visible ? 'text' : 'password'}
        value={value}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
      />
      <button
        type="button"
        className="dlgRevealBtn"
        aria-label={visible ? '隐藏密钥' : '显示密钥'}
        aria-pressed={visible}
        onClick={() => setVisible(state => !state)}
      >
        {visible ? (
          <svg {...ICON}>
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.5" />
            <path d="M4 4l16 16" />
          </svg>
        ) : (
          <svg {...ICON}>
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        )}
      </button>
    </div>
  );
}
