/**
 * 我的 Bangumi 分类导航
 *
 * 职责：渲染五个分类、计数、滑动下划线与搜索框。
 * 边界：只读 props，切换与搜索由容器决定。
 */
import { SearchInput, Tabs } from '@noir/ui';
import type { ReactNode } from 'react';

/** 分类标识 */
export type MeTab = 'doing' | 'wish' | 'subs' | 'queue' | 'library';

/** 一个分类 */
export interface MeTabItem {
  /** 分类标识 */
  id: MeTab;
  /** 分类名 */
  label: string;
  /** 计数 */
  count: number | null;
}

/** 分类导航 */
export function MeTabs({
  items,
  current,
  onPick,
  query,
  onQuery,
  searchPlaceholder
}: {
  items: readonly MeTabItem[];
  current: MeTab;
  onPick(id: MeTab): void;
  query: string;
  onQuery(value: string): void;
  searchPlaceholder: string;
}): ReactNode {
  return (
    <div className="meBar">
      <Tabs
        label="我的收藏"
        className="meTabs"
        itemClassName="meTab"
        items={items.map(item => ({ ...item, value: item.id }))}
        value={current}
        onValueChange={v => onPick(v as MeTab)}
      />
      <SearchInput
        className="meFind"
        value={query}
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        onValueChange={onQuery}
      />
    </div>
  );
}
