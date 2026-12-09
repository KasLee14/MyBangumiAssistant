/**
 * 实验室种类列表
 *
 * 职责：按分组列出十七种结果并提供选中。
 * 边界：不做查询与预览，只负责导航。
 */
import type { ReactNode } from 'react';

import type { ToolResultKind } from '@bgm/contract';

import type { LabView } from '../../types/lab';

/** 列表入参 */
export interface LabKindListProps {
  /** 全部条目 */
  readonly views: readonly LabView[];
  /** 当前种类 */
  readonly current: ToolResultKind;
  /** 选中回调 */
  onSelect(kind: ToolResultKind): void;
}

/** 按分组归并条目 */
function groupOf(views: readonly LabView[]): Map<string, LabView[]> {
  const groups = new Map<string, LabView[]>();
  for (const view of views) {
    const list = groups.get(view.unit);
    if (list === undefined) groups.set(view.unit, [view]);
    else list.push(view);
  }
  return groups;
}

/** 实验室种类列表 */
export function LabKindList({ views, current, onSelect }: LabKindListProps): ReactNode {
  return (
    <aside className="labSide" aria-label="结果种类">
      <div className="labSideTitle">
        结果种类
        <span className="labSideCount">{views.length}</span>
      </div>
      <nav className="labList" aria-label="种类导航">
        {[...groupOf(views)].map(([unit, list]) => (
          <div key={unit}>
            <div className="labUnit">{unit}</div>
            {list.map(view => (
              <button
                key={view.kind}
                type="button"
                className="labCardRow"
                data-current={view.kind === current ? 'true' : 'false'}
                data-lab-kind={view.kind}
                onClick={() => onSelect(view.kind)}
              >
                <span className="labCardName">{view.name}</span>
                <span className="labCardKind">{view.kind}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
}
