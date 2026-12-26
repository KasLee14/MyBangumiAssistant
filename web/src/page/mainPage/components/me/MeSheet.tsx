/**
 * 右侧资源抽屉
 *
 * 职责：承载资源详情、订阅设置与选择番剧三屏，管进退场与焦点。
 * 边界：不决定屏内容，栈与数据由容器给。
 */
import { Drawer } from '@noir/ui';
import { useEffect, useRef, type ReactNode } from 'react';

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
  const exitedRef = useRef(onExited);
  useEffect(() => {
    exitedRef.current = onExited;
  }, [onExited]);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => exitedRef.current(), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);
  if (!depth) return null;
  return (
    <Drawer
      open={open && !suspended}
      title={title}
      className="meDrawer"
      onClose={onClose}
      {...(depth > 1 ? { onBack } : {})}
    >
      <div className="meSheetBody">{children}</div>
      {footer}
    </Drawer>
  );
}
