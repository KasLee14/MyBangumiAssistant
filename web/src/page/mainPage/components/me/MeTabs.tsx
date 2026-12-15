/**
 * 我的 Bangumi 分类导航
 *
 * 职责：渲染四个分类、计数、滑动下划线与搜索框。
 * 边界：只读 props，切换与搜索由容器决定。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';

/** 分类标识 */
export type MeTab = 'doing' | 'wish' | 'subs' | 'queue';

/** 一个分类 */
export interface MeTabItem {
  /** 分类标识 */
  id: MeTab;
  /** 分类名 */
  label: string;
  /** 计数 */
  count: number;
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
  const listRef = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  /** 把下划线对齐到当前分类 */
  const measure = useCallback((): void => {
    const list = listRef.current;
    if (list === null) return;
    const index = items.findIndex(item => item.id === current);
    if (index < 0) return;
    const target = list.querySelector<HTMLElement>(`[data-tab="${current}"]`);
    if (target === null) return;
    setInk(previous =>
      previous.left === target.offsetLeft && previous.width === target.offsetWidth
        ? previous
        : { left: target.offsetLeft, width: target.offsetWidth }
    );
  }, [current, items]);

  useLayoutEffect(measure, [measure]);

  useEffect(() => {
    const list = listRef.current;
    if (list === null) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div className="meBar">
      <div className="meTabs" role="tablist" aria-label="我的收藏" ref={listRef}>
        {items.map(item => (
          <button
            type="button"
            className="meTab"
            role="tab"
            key={item.id}
            data-tab={item.id}
            aria-selected={item.id === current}
            onClick={() => {
              onPick(item.id);
            }}
          >
            {item.label}
            <small>{item.count}</small>
          </button>
        ))}
        <span
          className="meInk"
          aria-hidden="true"
          style={
            {
              '--me-ink-left': `${ink.left}px`,
              '--me-ink-width': `${ink.width}px`
            } as CSSProperties
          }
        />
      </div>
      <label className="meFind">
        <MeIcon name="search" size={15} />
        <input
          type="search"
          value={query}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          onChange={event => {
            onQuery(event.target.value);
          }}
        />
        {query === '' ? null : (
          <button
            type="button"
            className="meFindClear"
            aria-label="清空搜索"
            onClick={() => {
              onQuery('');
            }}
          >
            <MeIcon name="close" size={12} />
          </button>
        )}
      </label>
    </div>
  );
}
