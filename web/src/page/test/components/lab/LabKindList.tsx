/**
 * 组件种类列表
 *
 * 职责：按分组列出十八种结果并提供选中。
 * 边界：只做导航，不查询、不预览。
 */
import type { ReactNode } from 'react';

import type { ToolResultKind } from '@bgm/contract';

import type { LabView } from '../../types/lab';
import { LabList } from './LabList';

/** 列表入参 */
export interface LabKindListProps {
  /** 全部条目 */
  readonly views: readonly LabView[];
  /** 当前种类 */
  readonly current: ToolResultKind;
  /** 选中回调 */
  onSelect(kind: ToolResultKind): void;
}

/** 组件种类列表 */
export function LabKindList({ views, current, onSelect }: LabKindListProps): ReactNode {
  return (
    <LabList
      title="结果种类"
      hook="kind"
      items={views.map(view => ({
        key: view.kind,
        name: view.name,
        sub: view.kind,
        unit: view.unit
      }))}
      current={current}
      onSelect={key => onSelect(key as ToolResultKind)}
    />
  );
}
