/**
 * 实验室导航列表
 *
 * 职责：按分组列出条目并处理选中，供种类与模板共用。
 * 边界：只做导航，不查询、不预览。
 */
import type { ReactNode } from 'react';

/** 导航钩子：种类或模板 */
export type LabListHook = 'kind' | 'template';

/** 一个导航条目 */
export interface LabListItem {
  /** 条目标识 */
  readonly key: string;
  /** 主文本 */
  readonly name: string;
  /** 次文本 */
  readonly sub: string;
  /** 分组 */
  readonly unit: string;
}

/** 导航列表入参 */
export interface LabListProps {
  /** 列表标题 */
  readonly title: string;
  /** 条目 */
  readonly items: readonly LabListItem[];
  /** 当前条目 */
  readonly current: string;
  /** 数据钩子 */
  readonly hook: LabListHook;
  /** 选中回调 */
  onSelect(key: string): void;
}

/** 按分组归并条目 */
function groupOf(items: readonly LabListItem[]): Map<string, LabListItem[]> {
  const groups = new Map<string, LabListItem[]>();
  for (const item of items) {
    const list = groups.get(item.unit);
    if (list === undefined) groups.set(item.unit, [item]);
    else list.push(item);
  }
  return groups;
}

/** 实验室导航列表 */
export function LabList({ title, items, current, hook, onSelect }: LabListProps): ReactNode {
  return (
    <aside className="labSide" aria-label={title}>
      <div className="labSideTitle">
        {title}
        <span className="labSideCount">{items.length}</span>
      </div>
      <nav className="labList" aria-label="导航">
        {[...groupOf(items)].map(([unit, list]) => (
          <div key={unit}>
            <div className="labUnit">{unit}</div>
            {list.map(item => (
              <button
                key={item.key}
                type="button"
                className="labCardRow"
                data-current={item.key === current ? 'true' : 'false'}
                data-lab-kind={hook === 'kind' ? item.key : undefined}
                data-lab-template={hook === 'template' ? item.key : undefined}
                onClick={() => onSelect(item.key)}
              >
                <span className="labCardName">{item.name}</span>
                <span className="labCardKind">{item.sub}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
}
