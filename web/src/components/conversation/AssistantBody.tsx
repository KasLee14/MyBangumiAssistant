/**
 * 助手正文
 *
 * 职责：把正文切成文本段与展示段，展示段按意图取数，文本段裁掉重复名单行。
 * 边界：不解析载荷字段；取数在 show/resolve，裁剪在 show/consume。
 */
import type { ReactNode } from 'react';

import type { MessageBlock, ToolItemView, ToolResultKind } from '@bgm/contract';

import { Markdown } from '../content';
import { BlockReveal } from '../motion/BlockReveal';
import {
  entityNamesOf,
  isMissing,
  maskPendingShow,
  pruneRepeatedLines,
  resolveShow,
  showHintLabel,
  splitShowLine,
  toolNameForKind,
  ToolResultView
} from '../views';
import type { ShowBlock, ShowData, ShowHint, ViewPool } from '../views';

/** 只有标点与空白的碎片：标记被拆开后的残留，不再单独成段 */
const DECORATION = /[\s（）()，,。.:：;；、\-—]/gu;

/** 判断是否只由标点与空白组成 */
function decorative(text: string): boolean {
  return text.replace(DECORATION, '') === '';
}

/** 一段正文：文本、展示或等待提示 */
type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'show'; block: ShowBlock; duplicate: boolean }
  | { kind: 'pending'; hint: ShowHint };

/** 拼接文本段并压掉首尾空行 */
function flush(segments: Segment[], buffer: string[]): void {
  const text = buffer.join('\n').replace(/^\n+|\n+$/gu, '');
  buffer.length = 0;
  if (text.trim() === '') return;
  segments.push({ kind: 'text', text });
}

/** 正文块切成文本段与展示段；代码围栏内不解析标记 */
function split(blocks: readonly MessageBlock[], seen: Set<string>): Segment[] {
  const segments: Segment[] = [];
  const buffer: string[] = [];
  let inCode = false;
  for (const block of blocks) {
    if (block.type !== 'text') continue;
    for (const line of block.text.split('\n')) {
      if (line.trimStart().startsWith('```')) {
        inCode = !inCode;
        buffer.push(line);
        continue;
      }
      if (!inCode) {
        const pieces = splitShowLine(line);
        if (pieces !== null) {
          for (const piece of pieces) {
            if (piece.kind === 'text') {
              if (!decorative(piece.text)) buffer.push(piece.text);
              continue;
            }
            flush(segments, buffer);
            segments.push({
              kind: 'show',
              block: piece.block,
              duplicate: seen.has(piece.block.key)
            });
            seen.add(piece.block.key);
          }
          continue;
        }
      }
      buffer.push(line);
    }
    flush(segments, buffer);
  }
  flush(segments, buffer);
  return segments;
}

/** 合成一条只用于渲染的工具条目 */
function showItem(
  kind: ToolResultKind,
  payload: Record<string, unknown>,
  key: string
): ToolItemView {
  return {
    kind: 'tool',
    id: 0,
    version: 0,
    turn: 0,
    step: 0,
    callId: key,
    name: toolNameForKind(kind) ?? 'unknown',
    title: '',
    family: 'tools',
    summary: '',
    state: 'ok',
    access: 'read',
    startedAt: 0,
    endedAt: 0,
    durationMs: 0,
    result: { blocks: [], isError: false, data: payload }
  };
}

/** 已告警过的取不到数的标记 */
const warnedMissing = new Set<string>();

/** 一条展示段 */
function ShowSegmentNode({
  block,
  data,
  duplicate,
  streaming
}: {
  block: ShowBlock;
  data: ShowData;
  duplicate: boolean;
  /** 是否仍在逐字输出 */
  streaming: boolean;
}): ReactNode {
  if (isMissing(data)) {
    if (streaming)
      return <ShowPending hint={{ kind: 'label', text: showHintLabel(block.intent) }} />;
    if (!warnedMissing.has(block.raw)) {
      warnedMissing.add(block.raw);
      console.warn(`[show] 标记取不到数：${block.raw}`);
    }
    return (
      <p
        className="vSectionNote"
        title={block.raw}
      >{`这轮没有取到${data.missing}，暂时无法展开。`}</p>
    );
  }
  if (duplicate) return <p className="vSectionNote">同上</p>;
  const dropped = data.dropped;
  return (
    <>
      <ToolResultView item={showItem(data.kind, data.payload, block.key)} />
      {dropped === undefined ? null : (
        <p className="vSectionNote">{`其中 ${dropped} 项没有取到。`}</p>
      )}
    </>
  );
}

/** 正文里的轻量等待提示 */
function ShowPending({ hint }: { hint: ShowHint }): ReactNode {
  if (hint.kind === 'dots')
    return (
      <p className="showPending" role="status" aria-label="正在整理内容">
        <span className="showPendingDots" aria-hidden="true">
          •••
        </span>
      </p>
    );
  return (
    <p className="showPending" role="status">
      {hint.text}
    </p>
  );
}

/** 助手正文：文本与展示交替 */
export function AssistantBody({
  blocks,
  pool,
  animate = false,
  streaming = false
}: {
  blocks: readonly MessageBlock[];
  pool: ViewPool;
  /** 是否挂文本入场动画 */
  animate?: boolean;
  /** 是否仍在逐字输出 */
  streaming?: boolean;
}): ReactNode {
  const seen = new Set<string>();
  const masked = maskPendingShow(blocks, streaming);
  const segments = split(masked.blocks, seen);
  if (masked.hint !== null) segments.push({ kind: 'pending', hint: masked.hint });
  const resolved = new Map<number, ShowData>();
  const names = new Set<string>();
  segments.forEach((segment, index) => {
    if (segment.kind !== 'show') return;
    const data = resolveShow(segment.block, pool);
    resolved.set(index, data);
    if (isMissing(data)) return;
    for (const name of entityNamesOf(data.payload)) names.add(name);
  });
  const entityNames = [...names];
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === 'pending')
          return <ShowPending key="show-pending" hint={segment.hint} />;
        if (segment.kind === 'show') {
          const data = resolved.get(index);
          if (data === undefined) return null;
          return (
            <div className="appRow resultBlock" key={`show-${segment.block.key}-${index}`}>
              <ShowSegmentNode
                block={segment.block}
                data={data}
                duplicate={segment.duplicate}
                streaming={streaming}
              />
            </div>
          );
        }
        const pruned = pruneRepeatedLines(segment.text, entityNames);
        if (pruned.text.trim() === '') return null;
        return animate ? (
          <BlockReveal key={`text-${index}`} container="#app-stage-scroll">
            <Markdown text={pruned.text} streaming={streaming} />
          </BlockReveal>
        ) : (
          <Markdown key={`text-${index}`} text={pruned.text} streaming={streaming} />
        );
      })}
    </>
  );
}
