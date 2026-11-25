/**
 * 错峰入场容器
 *
 * 职责：给子元素逐项错峰入场的类名容器。
 * 边界：不管时长与位移，数值来自令牌。
 */
import type { ReactNode } from 'react';

/** 入参 */
export interface StaggerProps {
  /** 子元素 */
  children?: ReactNode;
  /** 附加类名 */
  className?: string | undefined;
}

/** 逐项错峰入场容器 */
export function Stagger({ children, className = '' }: StaggerProps): ReactNode {
  return <div className={`appStagger ${className}`.trim()}>{children}</div>;
}
