/**
 * 过程区
 *
 * 职责：渲染轮首头行与可折叠的过程行列表。
 * 边界：不计算汇总文案，文案来自 process 工具。
 */
import { memo, useEffect, useMemo, type ReactNode } from 'react';
import type { ReasoningItemView, TurnItemView } from '../../types/protocol';
import type { ProcessKind } from '../../types/process';
import type { ProcessItem } from '../../types/turns';
import { formatDuration, liveHeadTitle, processRowKey, settledProcessTitle, summarizeProcess } from '../../utils/process';
import { ChevronIcon, ProcessIcon, ReasoningIcon } from './ProcessIcons';
import { ProcessRow, ReasoningRow, useUntilFound } from './ProcessRows';

/** 流式思考行的行键 */
const LIVE_ROW_ID = -1;

/** 头行图标 */
function HeadIcon({ kind }: { kind: ProcessKind }): ReactNode {
  return kind === 'reasoning'
    ? <ReasoningIcon className="processIcon" />
    : <ProcessIcon family={kind} className="processIcon" />;
}

/** 头行图标的族 */
function headKind(summary: ReturnType<typeof summarizeProcess>): ProcessKind {
  if (summary.active !== null) {
    return summary.active.kind === 'reasoning' ? 'reasoning' : summary.active.family;
  }
  return summary.counts[0]?.[0] ?? 'reasoning';
}

/** 轮首头行 */
export const TurnProcessBar = memo(function TurnProcessBar({
  items, meta, running, cancelling, open, onToggle, reveal, thinking, status,
}: {
  items: readonly ProcessItem[];
  /** 宿主下发的轮次条目 */
  meta: TurnItemView | null;
  running: boolean;
  /** 是否正在停止 */
  cancelling: boolean;
  open: boolean;
  onToggle(open: boolean): void;
  /** 展开计数 */
  reveal: number;
  /** 流式思考正文 */
  thinking: string;
  /** 宿主状态文案 */
  status: string;
}): ReactNode {
  const summary = useMemo(() => summarizeProcess(items), [items]);
  useEffect(() => {
    if (reveal > 0) onToggle(true);
  }, [reveal, onToggle]);

  const expandable = items.length > 0 || (running && thinking !== '');
  const stopped = meta !== null && meta.status === 'aborted';
  const failed = meta !== null && meta.status === 'error';
  const elapsed = meta === null ? 0 : meta.endedAt - meta.startedAt;
  const title = running
    ? liveHeadTitle(summary, thinking, status)
    : elapsed > 0
      ? `已完成，用时 ${formatDuration(elapsed)}`
      : settledProcessTitle(summary);
  const headline = cancelling ? '正在停止' : stopped ? '已停止' : failed ? '处理失败' : title;

  return (
    <button
      type="button"
      className="procHead"
      data-state={stopped ? 'aborted' : failed ? 'error' : running ? 'running' : 'settled'}
      data-live={running || undefined}
      aria-expanded={expandable ? open : undefined}
      disabled={!expandable}
      onClick={() => { onToggle(!open); }}
    >
      <span className="procHeadIcon" aria-hidden="true">
        <span className="procHeadGlyph"><HeadIcon kind={headKind(summary)} /></span>
        {running ? (
          <span className="procHeadHover"><ChevronIcon className="procHeadChevron" /></span>
        ) : null}
      </span>
      <span className="procHeadText">{headline}</span>
      {!running && expandable ? <ChevronIcon className="procHeadChevron" /> : null}
    </button>
  );
});

/** 过程行列表 */
export const ProcessGroup = memo(function ProcessGroup({
  turn, items, open, openMap, lastResultKey, onToggle, onToggleRow, thinking,
}: {
  turn: number;
  items: readonly ProcessItem[];
  open: boolean;
  /** 全局展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 全对话最后一个带结果的工具行键 */
  lastResultKey: string | null;
  /** 整轮过程开合 */
  onToggle(open: boolean): void;
  onToggleRow(key: string, open: boolean): void;
  /** 流式思考正文 */
  thinking: string;
}): ReactNode {
  const body = useUntilFound(open, () => onToggle(true));
  const live: ReasoningItemView | null = thinking === '' ? null : {
    id: LIVE_ROW_ID,
    version: 1,
    kind: 'reasoning',
    turn,
    step: 0,
    text: thinking,
    state: 'running',
    startedAt: 0,
    endedAt: 0,
  };
  const liveKey = processRowKey(turn, LIVE_ROW_ID);
  return (
    <div ref={body} className="processGroupBody" hidden={!open}>
      {items.map(item => {
        const key = processRowKey(turn, item.id);
        const rowOpen = openMap[key] === true
          || (openMap[key] === undefined && key === lastResultKey);
        return (
          <ProcessRow
            key={item.id}
            item={item}
            open={rowOpen}
            onToggle={next => onToggleRow(key, next)}
          />
        );
      })}
      {live === null ? null : (
        <ReasoningRow
          item={live}
          open={openMap[liveKey] === true}
          onToggle={next => onToggleRow(liveKey, next)}
        />
      )}
    </div>
  );
});
