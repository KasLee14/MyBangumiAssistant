/**
 * 收尾提示行
 *
 * 职责：显示一轮的收尾说明与重试入口。
 * 边界：不判断收尾类型，结论由调用方给出。
 */
import { memo, type ReactNode } from 'react';

/** 提示行入参 */
export interface RecoveryRowProps {
  /** 给用户看的一句话 */
  text: string;
  /** 是否用错误语气（小号感叹号） */
  tone?: 'neutral' | 'error';
  /** 按钮文字；null 表示只有说明 */
  actionLabel?: string | null;
  /** 点按钮的回调 */
  onAction?: (() => void) | undefined;
  /** 按钮是否暂时不可点 */
  busy?: boolean;
}

/** 感叹号图标 */
function AlertIcon(): ReactNode {
  return (
    <span className="appRecoveryDot" aria-hidden="true">
      <svg className="appRecoveryAlertIcon" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M5 1.6v4.2" />
        <circle cx="5" cy="8.4" r="0.9" />
      </svg>
    </span>
  );
}

/** 重试图标 */
function RetryIcon(): ReactNode {
  return (
    <svg className="appRecoveryRetryIcon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.6 3.1v4h4" />
      <path d="M2.8 6.9a5.4 5.4 0 1 1 .8 4.5" />
    </svg>
  );
}

/** 收尾提示行 */
export const RecoveryRow = memo(function RecoveryRow({
  text,
  tone = 'neutral',
  actionLabel = null,
  onAction,
  busy = false
}: RecoveryRowProps): ReactNode {
  return (
    <div className="appRecovery" data-tone={tone} role="status">
      {tone === 'error' ? <AlertIcon /> : null}
      <span className="appRecoveryText">{text}</span>
      {actionLabel === null || onAction === undefined ? null : (
        <button type="button" className="appRecoveryAction" disabled={busy} onClick={onAction}>
          <RetryIcon />
          {actionLabel}
        </button>
      )}
    </div>
  );
});
