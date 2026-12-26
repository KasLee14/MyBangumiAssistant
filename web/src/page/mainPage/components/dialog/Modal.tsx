/**
 * 弹窗容器
 *
 * 职责：提供设置玻璃表面、标题区与动作区。
 * 边界：不做退场调度，调度在 DialogStage。
 */
import { useEffect, type ReactNode } from 'react';

/** 弹窗入参 */
interface ModalProps {
  /** 标题 */
  title: string;
  /** 副标题 */
  eyebrow?: string | undefined;
  /** 是否加宽 */
  wide?: boolean;
  /** 表面追加类名，宽弹窗用它改布局 */
  className?: string;
  /** 关闭回调 */
  onClose(): void;
  /** 内容 */
  children: ReactNode;
  /** 底部动作区 */
  footer?: ReactNode;
}

/** 居中弹窗容器 */
export function Modal({
  title,
  eyebrow,
  wide = false,
  className,
  onClose,
  children,
  footer
}: ModalProps): ReactNode {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const subtitleText = eyebrow && eyebrow !== title ? eyebrow : null;
  const content = (
    <div className="dlgPane">
      <div className="menuMaterial" />
      <button
        type="button"
        className="dlgCloseTop"
        onClick={onClose}
        aria-label="关闭"
        title="关闭"
      >
        ×
      </button>
      <div className="dlgHead">
        <h2 className="dlgTitle">{title}</h2>
        {subtitleText ? <p className="dlgSub">{subtitleText}</p> : null}
      </div>
      {children}
      {footer ? <div className="dlgActions">{footer}</div> : null}
    </div>
  );

  return (
    <section
      className={`appGlass modalSurface${className === undefined ? '' : ` ${className}`}`}
      data-wide={wide}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {content}
    </section>
  );
}
