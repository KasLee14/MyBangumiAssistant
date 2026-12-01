/**
 * 轮次
 *
 * 职责：把一轮按气泡、头行、过程、正文、状态排开。
 * 边界：不做分组，分组在 turns 工具。
 */
import { memo, type ReactNode } from 'react';
import type { MessageBlock, TranscriptItemView } from '../../types/protocol';
import type { TurnGroup } from '../../types/turns';
import { turnProcessKey } from '../../utils/process';
import { MessageBlocks } from '../content/MessageBlocks';
import { ConfirmationCard } from './ConfirmationCard';
import { LiveBody } from './LiveBody';
import { ErrorRow, NoticeRow, SessionBanner, UserBubble } from './MessageParts';
import { ProcessGroup, TurnProcessBar } from './ProcessGroup';
import { RunStatus } from './RunStatus';
import { TurnActions } from './TurnActions';

/** 已告警的未知条目 kind */
const warnedKinds = new Set<string>();

/** 基础条目类型 */
const BASE_KINDS: ReadonlySet<string> = new Set([
  'header', 'user', 'assistant', 'notice', 'error', 'reasoning', 'tool', 'turn', 'confirmation',
]);

/** 判断是否为基础条目 */
function isBaseKind(value: string): boolean {
  return BASE_KINDS.has(value);
}

/** 正在跑的那一轮的流式数据 */
export interface LiveTurn {
  /** 显示的正文块 */
  content: MessageBlock[];
  /** 思考正文 */
  thinking: string;
  /** 宿主状态文案 */
  status: string;
  /** 是否正在停止 */
  cancelling: boolean;
  /** 本轮起始时刻 */
  startedAt: number;
}

/** 按条目类型渲染正文行 */
function BodyItem({ item, animate, onConfirm, onReject }: {
  item: TranscriptItemView;
  /** 是否挂入场动画 */
  animate: boolean;
  onConfirm(id: string): void;
  onReject(id: string): void;
}): ReactNode {
  if (item.kind === 'assistant') {
    return (
      <div className="appRow assistantRow">
        <div className="assistantBody">
          <MessageBlocks blocks={item.content} animate={animate} />
        </div>
      </div>
    );
  }
  if (item.kind === 'notice') return <div className="appRow"><NoticeRow text={item.text} /></div>;
  if (item.kind === 'error') return <div className="appRow"><ErrorRow text={item.text} /></div>;
  if (item.kind === 'header') return <div className="appRow"><SessionBanner text={item.text} /></div>;
  if (item.kind === 'confirmation') {
    return (
      <div className="appRow">
        <ConfirmationCard confirmation={item.confirmation} answering={false} showActions={false} onConfirm={onConfirm} onReject={onReject} />
      </div>
    );
  }
  if (!isBaseKind(item.kind) && !warnedKinds.has(item.kind)) {
    warnedKinds.add(item.kind);
    console.warn(`[content] 未登记的条目 kind「${item.kind}」，该条目已丢弃。`);
  }
  return null;
}

/** 去掉最后一条助手正文，收尾播放期用 */
function withoutLastAssistant(items: TranscriptItemView[]): TranscriptItemView[] {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (items[index]?.kind !== 'assistant') continue;
    return [...items.slice(0, index), ...items.slice(index + 1)];
  }
  return items;
}

/** 一个轮次 */
export const Turn = memo(function Turn({
  turn, running, reveal, pacedTail = false, live = null, animate = true,
  openMap, lastResultKey, onToggleProcess, onToggleRow, onConfirm, onReject,
}: {
  turn: TurnGroup;
  running: boolean;
  reveal: number;
  /** 是否处于收尾播放 */
  pacedTail?: boolean;
  /** 正在跑的那一轮才有 */
  live?: LiveTurn | null;
  /** 是否挂入场动画 */
  animate?: boolean;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 全对话最后一个带结果的工具行键 */
  lastResultKey: string | null;
  onToggleProcess(key: string, open: boolean): void;
  onToggleRow(key: string, open: boolean): void;
  onConfirm(id: string): void;
  onReject(id: string): void;
}): ReactNode {
  const key = turnProcessKey(turn.turn);
  const hasResult = lastResultKey !== null && lastResultKey.startsWith(`${turn.turn}:`);
  const open = openMap[key] === true
    || (openMap[key] === undefined && hasResult);
  const body = pacedTail ? withoutLastAssistant(turn.body) : turn.body;
  const thinking = live?.thinking ?? '';
  const expandable = turn.process.length > 0 || (running && thinking !== '');
  const showHead = turn.meta !== null || running;
  const hasBody = body.length > 0 || (live !== null && live.content.length > 0);
  const since = live !== null && live.startedAt > 0
    ? live.startedAt
    : turn.meta?.startedAt ?? Date.now();
  return (
    <section className="appTurn" id={`turn-${turn.id}`} data-turn={turn.turn} data-turn-index={turn.turn}>
      <div className="appTurnStack">
        {turn.user ? <div className="appRow"><UserBubble text={turn.user.text} /></div> : null}
        {showHead ? (
          <div className="appRow processRow">
            <TurnProcessBar
              items={turn.process}
              meta={turn.meta}
              running={running}
              cancelling={live?.cancelling === true}
              open={open}
              onToggle={next => onToggleProcess(key, next)}
              reveal={reveal}
              thinking={thinking}
              status={live?.status ?? ''}
            />
            {expandable ? (
              <ProcessGroup
                turn={turn.turn}
                items={turn.process}
                open={open}
                openMap={openMap}
                lastResultKey={lastResultKey}
                onToggle={next => onToggleProcess(key, next)}
                onToggleRow={onToggleRow}
                thinking={thinking}
              />
            ) : null}
          </div>
        ) : null}
        {body.map(item => (
          <BodyItem key={item.id} item={item} animate={animate} onConfirm={onConfirm} onReject={onReject} />
        ))}
        {live !== null && live.content.length > 0 ? (
          <LiveBody blocks={live.content} cursor={running && !pacedTail} />
        ) : null}
        {running
          ? <RunStatus since={since} divided={hasBody || expandable} />
          : <TurnActions turn={turn} />}
      </div>
    </section>
  );
});
