/**
 * 内容块骨架
 *
 * 职责：在载荷未到时渲染与 kind 无关的占位。
 * 边界：不做载荷判定，也不显示提示。
 */
import type { ReactNode } from 'react';

/** 内容块骨架 */
export function ContentSkeleton(): ReactNode {
  return (
    <div
      className="contentBlock contentSkeleton"
      role="status"
      aria-busy="true"
      aria-label="正在接收内容"
    >
      <div className="contentSkeletonBar contentSkeletonTitle" />
      <div className="contentSkeletonBar" />
      <div className="contentSkeletonBar contentSkeletonShort" />
    </div>
  );
}
