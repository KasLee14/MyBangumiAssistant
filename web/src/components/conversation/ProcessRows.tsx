/**
 * 过程行
 *
 * 职责：渲染思考行与工具行，含折叠与子调用。
 * 边界：不读 store，展开状态由调用方传入。
 */
import { memo, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { ReasoningItemView, ToolItemView } from '../../types/protocol';
import { MessageBlocks } from '../content/MessageBlocks';
import { firstLine } from '../../utils/process';
import type { ProcessItem } from '../../types/turns';
import { TOOL_STATE } from '../../constants/tools';
import { toolBodyKind, toolExpandable } from '../../utils/toolViews';
import { ChevronIcon, ProcessIcon, ReasoningIcon } from './ProcessIcons';

/** 维护 until-found 折叠 */
export function useUntilFound(open: boolean, onReveal: () => void): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const reveal = useRef(onReveal);
  reveal.current = onReveal;
  useEffect(() => {
    const node = ref.current;
    if (node === null) return;
    if (open) node.removeAttribute('hidden');
    else node.setAttribute('hidden', 'until-found');
  }, [open]);
  useEffect(() => {
    const node = ref.current;
    if (node === null) return;
    const handler = (): void => reveal.current();
    node.addEventListener('beforematch', handler);
    return () => node.removeEventListener('beforematch', handler);
  }, []);
  return ref;
}

/** 思考行 */
export const ReasoningRow = memo(function ReasoningRow({ item, open, onToggle }: {
  item: ReasoningItemView;
  open: boolean;
  onToggle(open: boolean): void;
}): ReactNode {
  const running = item.state === 'running';
  const summary = firstLine(item.text, 80);
  const body = useUntilFound(open, () => onToggle(true));
  return (
    <div className="reasoningRow" data-open={open} data-state={running ? 'running' : 'ok'}>
      <button
        type="button"
        className="processRowTitle"
        aria-expanded={open}
        onClick={() => onToggle(!open)}
      >
        <ReasoningIcon className="processIcon" />
        <span className="processLabel">思考</span>
        {!open && summary ? (
          <>
            <span className="processSep" aria-hidden="true" />
            <span className="processSummary">{summary}</span>
          </>
        ) : null}
        <ChevronIcon className="processChevron" />
      </button>
      <div ref={body} className="reasoningBody" hidden={!open}>
        <pre className="reasoningText">{item.text}</pre>
      </div>
    </div>
  );
});

/** 按类型分发过程行 */
export const ProcessRow = memo(function ProcessRow({ item, open, onToggle }: {
  item: ProcessItem;
  open: boolean;
  onToggle(open: boolean): void;
}): ReactNode {
  return item.kind === 'reasoning'
    ? <ReasoningRow item={item} open={open} onToggle={onToggle} />
    : <ToolRow item={item} open={open} onToggle={onToggle} />;
});

/** 行内文本最大行数 */
const INLINE_LINE_LIMIT = 6;

/** 截断到最大行数 */
function inlineLines(text: string): string {
  const lines = text.split('\n');
  if (lines.length <= INLINE_LINE_LIMIT) return text;
  return `${lines.slice(0, INLINE_LINE_LIMIT).join('\n')}\n…（还有 ${lines.length - INLINE_LINE_LIMIT} 行）`;
}

/** 工具结果体 */
function ToolResultBody({ item }: { item: ToolItemView }): ReactNode {
  const kind = toolBodyKind(item);
  const result = item.result;
  if (result === undefined || kind === 'empty') return <div className="toolEmpty">暂无结果。</div>;
  return (
    <>
      {result.errorText !== undefined && result.isError ? (
        <div className="toolError" role="status">{result.errorText}</div>
      ) : null}
      {kind === 'blocks' ? (
        <div className="toolResult">
          <MessageBlocks blocks={result.blocks} animate={false} />
        </div>
      ) : null}
      {kind === 'text' && result.text !== undefined ? (
        <pre className="toolText">{result.text}</pre>
      ) : null}
      {result.truncated === true ? <div className="toolTruncated">结果已截断。</div> : null}
    </>
  );
}

/** 工具行 */
export const ToolRow = memo(function ToolRow({ item, open, onToggle, depth = 0 }: {
  item: ToolItemView;
  open: boolean;
  onToggle(open: boolean): void;
  /** 子调用缩进层级 */
  depth?: number;
}): ReactNode {
  const state = TOOL_STATE[item.state];
  const expandable = toolExpandable(item);
  const body = useUntilFound(open, () => onToggle(true));
  /** 子调用开合状态 */
  const [openCalls, setOpenCalls] = useState<Record<string, boolean>>({});
  const inline = item.showDetail === true && item.result?.text !== undefined && item.result.text.trim().length > 0;
  return (
    <div className="toolRow" data-state={item.state} data-family={item.family} data-open={open} data-depth={depth}>
      <button
        type="button"
        className="processRowTitle"
        aria-expanded={expandable ? open : undefined}
        disabled={!expandable}
        onClick={() => { if (expandable) onToggle(!open); }}
      >
        <ProcessIcon family={item.family} className="processIcon" />
        <span className="processLabel">{item.title}</span>
        {item.summary ? (
          <>
            <span className="processSep" aria-hidden="true" />
            <span className="processSummary">{item.summary}</span>
          </>
        ) : null}
        <span className="processState" data-state={item.state}>
          <span aria-hidden="true">{state.mark}</span>
          <span className="visuallyHidden">{state.label}</span>
        </span>
        {expandable ? <ChevronIcon className="processChevron" /> : null}
      </button>
      {inline && item.result?.text !== undefined ? (
        <pre className="toolInlineText">{inlineLines(item.result.text)}</pre>
      ) : null}
      {expandable ? (
        <div ref={body} className="processBody" hidden={!open}>
          {item.argsText !== undefined ? (
            <div className="toolArgs">
              <span className="toolArgsLabel">参数</span>
              <pre className="toolArgsText">{item.argsText}</pre>
            </div>
          ) : null}
          <ToolResultBody item={item} />
          {item.subCalls !== undefined && item.subCalls.length > 0 ? (
            <div className="toolSubCalls">
              {item.subCalls.map(call => (
                <ToolRow
                  key={call.callId}
                  item={call}
                  open={openCalls[call.callId] === true}
                  onToggle={next => setOpenCalls(current => ({ ...current, [call.callId]: next }))}
                  depth={depth + 1}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
