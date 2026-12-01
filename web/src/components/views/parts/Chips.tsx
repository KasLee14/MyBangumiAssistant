/**
 * 视图标签片
 *
 * 职责：把字符串列表渲染成标签片，超出上限显示 +N。
 * 边界：只做截断与计数，不做标签排序或去重。
 */
import type { ReactNode } from 'react';

/** 默认最多显示的标签片数 */
const DEFAULT_LIMIT = 6;

/** 标签片组入参 */
export interface ChipsProps {
  /** 标签列表 */
  items: readonly string[] | null | undefined;
  /** 最多显示几条 */
  limit?: number | undefined;
}

/** 标签片组：空列表返回 null */
export function Chips({ items, limit = DEFAULT_LIMIT }: ChipsProps): ReactNode {
  const list = (items ?? []).filter(item => typeof item === 'string' && item.length > 0);
  if (list.length === 0) return null;
  const shown = list.slice(0, limit);
  const rest = list.length - shown.length;
  return (
    <span className="vChips">
      {shown.map((item, index) => <span className="vChip" key={`${item}-${index}`}>{item}</span>)}
      {rest > 0 ? <span className="vChip" data-more="1">{`+${rest}`}</span> : null}
    </span>
  );
}
