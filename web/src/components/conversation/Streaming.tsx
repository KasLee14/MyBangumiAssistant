/**
 * 流式区
 *
 * 职责：渲染流式正文、思考块与运行状态行。
 * 边界：不推进文字节奏，推进在 pacing。
 */
import { memo, useEffect, useState, type ReactNode } from 'react';
import type { MessageBlock, ReasoningItemView } from '../../types/protocol';
import { MessageBlocks } from '../content/MessageBlocks';
import { TextType } from '../motion/vendor/TextType';
import { ReasoningRow } from './ProcessRows';

/** 已运行秒数 */
const Clock = memo(function Clock({ startedAt }: { startedAt: number }): ReactNode {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [startedAt]);
  return <span>{Math.max(0, Math.floor((now - startedAt) / 1000))}秒</span>;
});

/** 流式正文与末尾光标 */
const LiveBlocks = memo(function LiveBlocks({ blocks, cursor }: { blocks: MessageBlock[]; cursor: boolean }): ReactNode {
  return (
    <div className="appStreaming">
      <div className="appStreamingBody">
        <MessageBlocks blocks={blocks} streaming />
        {cursor ? (
          <span className="appStreamingCursorRow">
            <TextType
              as="span"
              text=""
              loop={false}
              showCursor
              cursorCharacter={'\u00a0'}
              cursorClassName="appStreamingCursor"
              className="appStreamingCursorHolder"
              aria-hidden="true"
            />
          </span>
        ) : null}
      </div>
    </div>
  );
});

/** 流式思考块 */
const ThinkingLive = memo(function ThinkingLive({ text }: { text: string }): ReactNode {
  const [open, setOpen] = useState(false);
  const item: ReasoningItemView = {
    id: -1, version: 1, kind: 'reasoning', turn: 0, step: 0,
    text, state: 'running', startedAt: 0, endedAt: 0,
  };
  return <ReasoningRow item={item} open={open} onToggle={setOpen} />;
});

/** 进行中的状态行 */
const RunningRow = memo(function RunningRow({ status, cancelling, startedAt }: {
  status: string;
  cancelling: boolean;
  startedAt: number;
}): ReactNode {
  return (
    <div className="running">
      <span>{cancelling ? '正在停止；已发出的变更会先核查结果' : status}</span>
      <Clock startedAt={startedAt} />
      <span>· Esc 停止</span>
    </div>
  );
});

/** 流式区入口 */
export function Streaming({ liveContent, liveThinking, busy, status, cancelling, startedAt }: {
  liveContent: MessageBlock[];
  liveThinking: string;
  busy: boolean;
  status: string;
  cancelling: boolean;
  startedAt: number;
}): ReactNode {
  return (
    <>
      {liveContent.length > 0 ? <LiveBlocks blocks={liveContent} cursor={busy} /> : null}
      {liveThinking ? <ThinkingLive text={liveThinking} /> : null}
      {busy ? <RunningRow status={status} cancelling={cancelling} startedAt={startedAt} /> : null}
    </>
  );
}
