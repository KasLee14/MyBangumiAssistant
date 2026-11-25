/**
 * 过程区
 *
 * 职责：渲染轮首控制行与可折叠的过程行列表。
 * 边界：不计算汇总文案，文案来自 process 工具。
 */
import { memo, useEffect, useMemo, type ReactNode } from 'react';
import type { TurnItemView } from '../../types/protocol';
import type { ProcessItem } from '../../types/turns';
import { formatDuration, liveProcessTitle, processRowKey, settledProcessTitle, summarizeProcess } from '../../utils/process';
import { ChevronIcon } from './ProcessIcons';
import { ProcessRow, useUntilFound } from './ProcessRows';

/** 轮首控制行 */
export const TurnProcessBar = memo(function TurnProcessBar({ items, meta, running, open, onToggle, reveal }: {
  items: readonly ProcessItem[];
  /** 宿主下发的轮次条目 */
  meta: TurnItemView | null;
  running: boolean;
  open: boolean;
  onToggle(open: boolean): void;
  /** 展开计数 */
  reveal: number;
}): ReactNode {
  const summary = useMemo(() => summarizeProcess(items), [items]);
  useEffect(() => {
    if (reveal > 0) onToggle(true);
  }, [reveal, onToggle]);

  const stopped = meta !== null && meta.status === 'aborted';
  const failed = meta !== null && meta.status === 'error';
  const settled = meta !== null && meta.endedAt > meta.startedAt && !running;
  const title = running
    ? liveProcessTitle(summary)
    : settled
      ? `已完成，用时 ${formatDuration(meta.endedAt - meta.startedAt)}`
      : settledProcessTitle(summary);
  const headline = stopped ? '已停止' : failed ? '处理失败' : title;

  return (
    <div className="processBar" data-open={open} data-running={running} data-state={stopped ? 'aborted' : failed ? 'error' : running ? 'running' : 'ok'}>
      <button
        type="button"
        className="processBarTitle"
        aria-expanded={open}
        onClick={() => onToggle(!open)}
      >
        <ChevronIcon className="processChevron" />
        <span className="processBarText">{headline}</span>
        {running && summary.counts.length > 0 ? (
          <>
            <span className="processSep" aria-hidden="true" />
            <span className="processBarSummary">{settledProcessTitle(summary)}</span>
          </>
        ) : null}
        <span className="processBarCount">{summary.total} 步</span>
      </button>
    </div>
  );
});

/** 过程行列表 */
export const ProcessGroup = memo(function ProcessGroup({ turn, items, open, openMap, onToggle, onToggleRow }: {
  turn: number;
  items: readonly ProcessItem[];
  open: boolean;
  /** 全局展开状态表 */
  openMap: Readonly<Record<string, boolean>>;
  /** 整轮过程开合 */
  onToggle(open: boolean): void;
  onToggleRow(key: string, open: boolean): void;
}): ReactNode {
  const body = useUntilFound(open, () => onToggle(true));
  return (
    <div ref={body} className="processGroupBody" hidden={!open}>
      {items.map(item => {
        const key = processRowKey(turn, item.id);
        return (
          <ProcessRow
            key={item.id}
            item={item}
            open={openMap[key] === true}
            onToggle={next => onToggleRow(key, next)}
          />
        );
      })}
    </div>
  );
});
