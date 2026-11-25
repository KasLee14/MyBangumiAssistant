/**
 * 轮次
 *
 * 职责：把一轮按气泡、过程区、主体、轮尾排开。
 * 边界：不做分组，分组在 turns 工具。
 */
import { memo, type ReactNode } from 'react';
import type { TranscriptItemView } from '../../types/protocol';
import type { TurnGroup } from '../../types/turns';
import { turnProcessKey } from '../../utils/process';
import { MessageBlocks } from '../content/MessageBlocks';
import { isBaseTranscriptKind } from '../content/registry';
import { ConfirmationCard } from './ConfirmationCard';
import { ErrorRow, NoticeRow, SessionBanner, UserBubble } from './MessageParts';
import { ProcessGroup, TurnProcessBar } from './ProcessGroup';
import { TurnActions } from './TurnActions';

/** 已告警的未知条目 kind */
const warnedKinds = new Set<string>();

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
  if (!isBaseTranscriptKind(item.kind) && !warnedKinds.has(item.kind)) {
    warnedKinds.add(item.kind);
    console.warn(`[content] 未登记的条目 kind「${item.kind}」，该条目已丢弃。`);
  }
  return null;
}

/** 一个轮次 */
export const Turn = memo(function Turn({
  turn, running, reveal, hideAssistant = false, animate = true,
  openMap, onToggleProcess, onToggleRow, onConfirm, onReject,
}: {
  turn: TurnGroup;
  running: boolean;
  reveal: number;
  /** 收尾播放期间隐藏助手正文 */
  hideAssistant?: boolean;
  /** 是否挂入场动画 */
  animate?: boolean;
  /** 过程区展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  onToggleProcess(key: string, open: boolean): void;
  onToggleRow(key: string, open: boolean): void;
  onConfirm(id: string): void;
  onReject(id: string): void;
}): ReactNode {
  const body = hideAssistant ? turn.body.filter(item => item.kind !== 'assistant') : turn.body;
  const key = turnProcessKey(turn.turn);
  const recorded = openMap[key];
  const processOpen = recorded === undefined ? running : recorded;
  return (
    <section className="appTurn" id={`turn-${turn.id}`} data-turn={turn.id} data-turn-index={turn.turn}>
      <div className="appTurnStack">
        {turn.user ? <div className="appRow"><UserBubble text={turn.user.text} /></div> : null}
        {turn.process.length > 0 ? (
          <div className="appRow processRow">
            <TurnProcessBar
              items={turn.process}
              meta={turn.meta}
              running={running}
              open={processOpen}
              onToggle={next => onToggleProcess(key, next)}
              reveal={reveal}
            />
            <ProcessGroup
              turn={turn.turn}
              items={turn.process}
              open={processOpen}
              openMap={openMap}
              onToggle={next => onToggleProcess(key, next)}
              onToggleRow={onToggleRow}
            />
          </div>
        ) : null}
        {body.map(item => (
          <BodyItem key={item.id} item={item} animate={animate} onConfirm={onConfirm} onReject={onReject} />
        ))}
        {hideAssistant ? null : <TurnActions turn={turn} />}
      </div>
    </section>
  );
});
