/**
 * 流式正文
 *
 * 职责：在轮次内渲染正在增长的正文与末尾光标。
 * 边界：不推进文字节奏，推进在 pacing。
 */
import { memo, type ReactNode } from 'react';

import type { MessageBlock } from '../../types/protocol';
import { StreamingCursor } from '../motion/StreamingCursor';
import type { ViewPool } from '../views';
import { AssistantBody } from './AssistantBody';

/** 流式正文与光标 */
export const LiveBody = memo(function LiveBody({
  blocks,
  pool,
  cursor
}: {
  /** 当前显示的正文块 */
  blocks: MessageBlock[];
  /** 会话数据池：正文里的展示标记从这里取数 */
  pool: ViewPool;
  /** 是否显示末尾光标 */
  cursor: boolean;
}): ReactNode {
  return (
    <div className="appRow assistantRow">
      <div className="assistantBody">
        <AssistantBody blocks={blocks} pool={pool} />
        {cursor ? (
          <span className="liveCursorRow">
            <StreamingCursor />
          </span>
        ) : null}
      </div>
    </div>
  );
});
