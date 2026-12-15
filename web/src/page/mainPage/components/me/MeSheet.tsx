/**
 * 右侧资源抽屉
 *
 * 职责：承载资源详情、订阅设置与选择番剧三屏，管进退场与焦点。
 * 边界：不决定屏内容，栈与数据由容器给。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';

/** 退场时长，与 CSS 一致 */
const EXIT_MS = 260;

/** 抽屉容器 */
export function MeSheet({
  suspended,
  open,
  title,
  depth,
  onBack,
  onClose,
  onExited,
  children,
  footer
}: {
  suspended: boolean;
  open: boolean;
  title: string;
  depth: number;
  onBack(): void;
  onClose(): void;
  onExited(): void;
  children: ReactNode;
  footer?: ReactNode;
}): ReactNode {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const exitedRef = useRef(onExited);

  useEffect(() => {
    exitedRef.current = onExited;
  }, [onExited]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = requestAnimationFrame(() => {
        setShown(true);
      });
      return () => {
        cancelAnimationFrame(frame);
      };
    }
    setShown(false);
    const timer = setTimeout(() => {
      setMounted(false);
      exitedRef.current();
    }, EXIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>('[data-focus-start]')?.focus({ preventScroll: true });
    return () => {
      restoreRef.current?.focus({ preventScroll: true });
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted || suspended) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onBack();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const focusable = [
        ...panel.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ].filter(node => !node.hasAttribute('disabled') && node.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
    };
  }, [mounted, onBack, suspended]);

  if (!mounted) return null;
  return (
    <div inert={suspended} className="meSheet" data-shown={shown}>
      <div
        className="meSheetBackdrop"
        role="presentation"
        onClick={() => {
          onClose();
        }}
      />
      <section
        className="meSheetPanel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={panelRef}
      >
        <div className="meSheetTop">
          {depth > 1 ? (
            <button
              type="button"
              className="meIconBtn"
              title="返回"
              aria-label="返回"
              data-focus-start
              onClick={onBack}
            >
              <MeIcon name="left" size={17} />
            </button>
          ) : null}
          <h2 className="meSheetTitle">{title}</h2>
          <button
            type="button"
            className="meIconBtn"
            title="关闭"
            aria-label="关闭"
            {...(depth > 1 ? {} : { 'data-focus-start': true })}
            onClick={onClose}
          >
            <MeIcon name="close" size={17} />
          </button>
        </div>
        <div className="meSheetBody">{children}</div>
        {footer === undefined ? null : <div className="meSheetFoot">{footer}</div>}
      </section>
    </div>
  );
}
