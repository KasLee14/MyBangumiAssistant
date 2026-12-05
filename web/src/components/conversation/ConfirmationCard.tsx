/**
 * 写入确认卡
 *
 * 职责：展示写入预览，接管输入区时给出动作按钮。
 * 边界：不发起请求，应答由调用方处理。
 */
import type { ReactNode } from 'react';
import type { ConfirmationView } from '../../types/protocol';

/** 确认卡入参 */
interface ConfirmationCardProps {
  /** 宿主给出的确认内容 */
  confirmation: ConfirmationView;
  /** 本条应答是否在途 */
  answering: boolean;
  /** 是否显示确认与取消按钮 */
  showActions: boolean;
  /** 接受确认；只在显示按钮时给 */
  onConfirm?(id: string): void;
  /** 拒绝确认；只在显示按钮时给 */
  onReject?(id: string): void;
}

/** 状态标签 */
const STATE_LABEL: Record<ConfirmationView['state'], string> = {
  pending: '待授权',
  accepted: '已授权',
  rejected: '已取消',
  expired: '已过期',
};

/** 确认卡 */
export function ConfirmationCard({ confirmation, answering, showActions, onConfirm, onReject }: ConfirmationCardProps): ReactNode {
  const pending = confirmation.state === 'pending';
  if (pending && !showActions) return null;
  const actions = showActions && pending;
  return (
    <section className="planCard" data-state={confirmation.state} aria-label="操作授权">
      <header className="planStrip">
        <span className="planTitle">{confirmation.title}</span>
        <span>{STATE_LABEL[confirmation.state]}</span>
      </header>
      <div className="planBody">
        <div className="planPreview">{confirmation.preview}</div>
        {confirmation.hint ? <p className="planNote">{confirmation.hint}</p> : null}
      </div>
      {actions ? (
        <div className="planActions">
          <button type="button" className="button outline reject" disabled={answering} onClick={() => onReject?.(confirmation.id)}>取消</button>
          <button type="button" className="button primary" disabled={answering} onClick={() => onConfirm?.(confirmation.id)}>{confirmation.confirmLabel ?? '确认授权'}</button>
        </div>
      ) : null}
    </section>
  );
}
