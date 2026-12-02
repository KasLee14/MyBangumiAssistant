/**
 * 轮次
 *
 * 职责：把一轮按气泡、头行、过程、视图、正文、状态排开。
 * 边界：不做分组，分组在 turns 工具。
 */
import { memo, useEffect, type ReactNode } from 'react';
import type { MessageBlock, ToolItemView, TranscriptItemView } from '../../types/protocol';
import type { ProcessItem, TurnGroup } from '../../types/turns';
import type { ViewPool } from '../views/markup';
import { turnProcessKey } from '../../utils/process';
import { AssistantBody } from './AssistantBody';
import { ConfirmationCard } from './ConfirmationCard';
import { LiveBody } from './LiveBody';
import { ErrorRow, NoticeRow, SessionBanner, UserBubble } from './MessageParts';
import { ProcessGroup, TurnProcessBar } from './ProcessGroup';
import { RunStatus } from './RunStatus';
import { ToolResultCard } from './ToolResultCard';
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
function BodyItem({ item, pool, animate, onConfirm, onReject }: {
  item: TranscriptItemView;
  /** 会话数据池：正文里的视图标记从这里取数 */
  pool: ViewPool;
  /** 是否挂入场动画 */
  animate: boolean;
  onConfirm(id: string): void;
  onReject(id: string): void;
}): ReactNode {
  if (item.kind === 'assistant') {
    return (
      <div className="appRow assistantRow">
        <div className="assistantBody">
          <AssistantBody blocks={item.content} pool={pool} animate={animate} />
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

/** 轮次的渲染序 */
type TurnEntry =
  | { kind: 'body'; item: TranscriptItemView }
  | { kind: 'result'; item: ToolItemView };

/** 把失败结果按步序号织进正文；成功结果由正文标记渲染 */
function interleave(
  body: readonly TranscriptItemView[],
  process: readonly ProcessItem[],
): TurnEntry[] {
  const results = process.filter(
    (item): item is ToolItemView => item.kind === 'tool' && item.result?.isError === true,
  );
  const entries: TurnEntry[] = [];
  let next = 0;
  /** 取满足条件的后续结果 */
  const take = (limit: (step: number) => boolean): void => {
    while (next < results.length) {
      const result = results[next];
      if (result === undefined || !limit(result.step)) return;
      entries.push({ kind: 'result', item: result });
      next += 1;
    }
  };
  for (const item of body) {
    if (item.kind !== 'assistant') {
      entries.push({ kind: 'body', item });
      continue;
    }
    take(step => step < item.step);
    entries.push({ kind: 'body', item });
    take(step => step === item.step);
  }
  take(() => true);
  return entries;
}

/** 已告警过的「该用视图却用文本」轮次 */
const warnedTurns = new Set<string>();

/** 一个轮次 */
export const Turn = memo(function Turn({
  turn, running, pacedTail = false, live = null, animate = true,
  sessionId, pool, openMap, onToggleProcess, onToggleRow, onConfirm, onReject, onSendSuggestion,
}: {
  turn: TurnGroup;
  running: boolean;
  /** 是否处于收尾播放 */
  pacedTail?: boolean;
  /** 正在跑的那一轮才有 */
  live?: LiveTurn | null;
  /** 是否挂入场动画 */
  animate?: boolean;
  /** 会话 id：过程区展开状态按会话隔离 */
  sessionId: string;
  /** 会话数据池：正文里的视图标记从这里取数 */
  pool: ViewPool;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  onToggleProcess(key: string, open: boolean): void;
  onToggleRow(key: string, open: boolean): void;
  onConfirm(id: string): void;
  onReject(id: string): void;
  /** 点击追问胶囊时直接发送 */
  onSendSuggestion?: ((text: string) => void) | undefined;
}): ReactNode {
  const key = turnProcessKey(sessionId, turn.turn);
  const open = openMap[key] === true;

  useEffect(() => {
    if (turn.meta === null || turn.meta.status === 'open') return;
    if (warnedTurns.has(key)) return;
    if (!turn.process.some(item => item.kind === 'tool' && item.result?.data !== undefined)) return;
    const text = turn.body
      .filter((item): item is Extract<TranscriptItemView, { kind: 'assistant' }> => item.kind === 'assistant')
      .flatMap(item => item.content)
      .filter((block): block is Extract<MessageBlock, { type: 'text' }> => block.type === 'text')
      .map(block => block.text)
      .join('\n');
    if (text.includes('[[view:')) return;
    warnedTurns.add(key);
    console.warn(`[markup] 本轮有工具结果但正文没有视图标记：${key}`);
  }, [turn, key]);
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
              thinking={thinking}
              status={live?.status ?? ''}
            />
            {expandable ? (
              <ProcessGroup
                turn={turn.turn}
                sessionId={sessionId}
                items={turn.process}
                open={open}
                openMap={openMap}
                onToggle={next => onToggleProcess(key, next)}
                onToggleRow={onToggleRow}
                thinking={thinking}
              />
            ) : null}
          </div>
        ) : null}
        {interleave(body, turn.process).map(entry => (
          entry.kind === 'result'
            ? <ToolResultCard key={`result-${entry.item.callId}`} item={entry.item} />
            : <BodyItem key={entry.item.id} item={entry.item} pool={pool} animate={animate} onConfirm={onConfirm} onReject={onReject} />
        ))}
        {live !== null && live.content.length > 0 ? (
          <LiveBody blocks={live.content} pool={pool} cursor={running && !pacedTail} />
        ) : null}
        {running
          ? <RunStatus since={since} divided={hasBody || expandable} />
          : <TurnActions turn={turn} onSendSuggestion={onSendSuggestion} />}
      </div>
    </section>
  );
});
