/**
 * 配置分段
 *
 * 职责：渲染配置视图切换项和随选中项移动的背景。
 * 边界：只做展示与交互，分段值与切换由调用方传入。
 */
import { SegmentedControl } from '@noir/ui';
import type { ReactNode } from 'react';

/** 一个分段 */
export interface SegmentItem {
  /** 分段值 */
  readonly value: string;
  /** 分段文案 */
  readonly label: string;
}

/** 配置分段入参 */
export interface SegmentProps {
  /** 分段清单 */
  readonly items: readonly SegmentItem[];
  /** 当前值 */
  readonly value: string;
  /** 切换回调 */
  readonly onChange: (value: string) => void;
  /** 尺寸档；侧栏里用 sm */
  readonly size?: 'md' | 'sm';
}

/** 配置分段 */
export function Segment({ items, value, onChange, size = 'md' }: SegmentProps): ReactNode {
  return (
    <SegmentedControl
      label="配置视图"
      items={items}
      value={value}
      onValueChange={onChange}
      size={size}
    />
  );
}
