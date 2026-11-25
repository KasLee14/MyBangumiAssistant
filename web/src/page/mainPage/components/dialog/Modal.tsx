/**
 * 弹窗容器
 *
 * 职责：提供遮罩、玻璃表面、标题区与动作区。
 * 边界：不做退场调度，调度在 DialogStage。
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';

/** 弹窗留场信息 */
interface DialogPresence {
  /** 是否正在退场 */
  leaving: boolean;
  /** 退场播完回调 */
  onExited(): void;
}

/** 默认留场信息 */
const PRESENCE_IDLE: DialogPresence = { leaving: false, onExited: () => {} };
/** 留场信息上下文 */
const DialogPresenceContext = createContext<DialogPresence>(PRESENCE_IDLE);

/** 下发留场信息 */
export function DialogPresenceProvider({ leaving, onExited, children }: { leaving: boolean; onExited(): void; children: ReactNode }): ReactNode {
  const memo = useMemo(() => ({ leaving, onExited }), [leaving, onExited]);
  return <DialogPresenceContext.Provider value={memo}>{children}</DialogPresenceContext.Provider>;
}

/** 取留场信息 */
export function useDialogPresence(): DialogPresence {
  return useContext(DialogPresenceContext);
}

/** 弹窗入参 */
interface ModalProps {
  /** 标题 */
  title: string;
  /** 副标题 */
  eyebrow?: string | undefined;
  /** 是否加宽 */
  wide?: boolean;
  /** 关闭回调 */
  onClose(): void;
  /** 内容 */
  children: ReactNode;
  /** 底部动作区 */
  footer?: ReactNode;
  /** 是否正在退场 */
  leaving?: boolean;
  /** 退场播完回调 */
  onExited?: (() => void) | undefined;
}

/** 居中弹窗容器 */
export function Modal({ title, eyebrow, wide = false, onClose, children, footer, leaving, onExited }: ModalProps): ReactNode {
  const fallback = useDialogPresence();
  const isLeaving = leaving ?? fallback.leaving;
  const notifyExited = onExited ?? fallback.onExited;

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useLayoutEffect(() => {
    if (!isLeaving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) notifyExited();
  }, [isLeaving, notifyExited]);

  const subtitleText = eyebrow && eyebrow !== title ? eyebrow : null;
  const content = (
    <div className="dlgPane">
      <div className="menuMaterial" />
      <button type="button" className="dlgCloseTop" onClick={onClose} aria-label="关闭" title="关闭">×</button>
      <div className="dlgHead">
        <h2 className="dlgTitle">{title}</h2>
        {subtitleText ? <p className="dlgSub">{subtitleText}</p> : null}
      </div>
      {children}
      {footer ? <div className="dlgActions">{footer}</div> : null}
    </div>
  );

  return (
    <div
      className="modalOverlay"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        className="appGlass modalSurface"
        data-wide={wide}
        data-leaving={isLeaving || undefined}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onAnimationEnd={event => {
          if (event.target !== event.currentTarget || event.animationName !== 'modalOut') return;
          notifyExited();
        }}
      >
        {content}
      </section>
    </div>
  );
}
