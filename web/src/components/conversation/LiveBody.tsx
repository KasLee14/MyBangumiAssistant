/**
 * 流式正文
 *
 * 职责：在轮次内渲染正在增长的正文与末尾光标。
 * 边界：不推进文字节奏，推进在 pacing。
 */
import { memo, type ReactNode } from 'react';
import type { MessageBlock } from '../../types/protocol';
import { MessageBlocks } from '../content/MessageBlocks';
import { StreamingCursor } from '../motion/StreamingCursor';

/** 流式正文与光标 */
export const LiveBody = memo(function LiveBody({ blocks, cursor }: {
  /** 当前显示的正文块 */
  blocks: MessageBlock[];
  /** 是否显示末尾光标 */
  cursor: boolean;
}): ReactNode {
  return (
    <div className="appRow assistantRow">
      <div className="assistantBody">
        <MessageBlocks blocks={blocks} streaming />
        {cursor ? (
          <span className="liveCursorRow">
            <StreamingCursor />
          </span>
        ) : null}
      </div>
    </div>
  );
});
