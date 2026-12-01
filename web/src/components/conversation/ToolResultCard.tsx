/**
 * 工具结果卡
 *
 * 职责：把一条带结构化结果的工具渲染成可见视图。
 * 边界：只判有无结果，状态与回落交给视图容器。
 */
import { memo, type ReactNode } from 'react';
import type { ProcessItem } from '../../types/turns';
import type { ToolItemView } from '../../types/protocol';
import { ToolResultView } from '../views/ToolResultView';

/** 判断工具项有没有可展示的结果 */
export function hasVisibleResult(item: ProcessItem): item is ToolItemView {
  return item.kind === 'tool'
    && (item.result?.isError === true || item.result?.data !== undefined);
}

/** 单条工具结果卡 */
export const ToolResultCard = memo(function ToolResultCard({ item }: {
  item: ToolItemView;
}): ReactNode {
  return (
    <div className="appRow resultBlock">
      <ToolResultView item={item} />
    </div>
  );
});
