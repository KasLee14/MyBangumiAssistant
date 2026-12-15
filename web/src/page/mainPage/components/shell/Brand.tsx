/**
 * 主界面品牌标识
 *
 * 职责：统一开屏、侧栏与收起入口的图标和字标。
 * 边界：交互与连接状态由外壳决定。
 */
import type { ReactNode } from 'react';

/** 显示圆角石墨银图标 */
export function BrandIcon(): ReactNode {
  return <img className="appBrandIcon" src="/app-icon.png" alt="" draggable={false} />;
}

/** 显示中英文字标 */
export function BrandName(): ReactNode {
  return (
    <span className="appBrandName">
      Bangumi <span>助手</span>
    </span>
  );
}
