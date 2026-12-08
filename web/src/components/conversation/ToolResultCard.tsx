/**
 * 工具结果卡
 *
 * 职责：把一条带结构化结果的工具渲染成可见视图。
 * 边界：只判有无结果，状态与回落交给视图容器。
 */
import { memo, type ReactNode } from 'react';

import type { ToolItemView } from '../../types/protocol';
import { ToolResultView } from '../views';

/** 单条工具结果卡 */
export const ToolResultCard = memo(function ToolResultCard({
  item
}: {
  item: ToolItemView;
}): ReactNode {
  return (
    <div className="appRow resultBlock">
      <ToolResultView item={item} />
    </div>
  );
});
