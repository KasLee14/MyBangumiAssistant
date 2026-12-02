/**
 * 助手正文
 *
 * 职责：把正文按行切成文本与视图标记，文本走 Markdown，标记渲染成组件。
 * 边界：不解析载荷字段；取数与合成在 views/markup。
 */
import type { ReactNode } from 'react';
import type { MessageBlock, ToolItemView } from '@bgm/contract';
import { BlockReveal } from '../motion/BlockReveal';
import { Markdown } from '../content/markdown';
import {
  buildView,
  parseViewMarkup,
  toolNameForKind,
  viewKey,
  type ViewMarkup,
  type ViewPool,
} from '../views/markup';
import { ToolResultView } from '../views/ToolResultView';

/** 已告警过的降级标记 */
const warned = new Set<string>();

/** 一段正文：文本或视图 */
type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'view'; markup: ViewMarkup; key: string; duplicate: boolean };

/** 拼接文本段并压掉首尾空行 */
function flush(segments: Segment[], buffer: string[]): void {
  const text = buffer.join('\n').replace(/^\n+|\n+$/gu, '');
  buffer.length = 0;
  if (text.trim() === '') return;
  segments.push({ kind: 'text', text });
}

/** 正文块切成文本段与视图段；代码围栏内不解析标记 */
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
        const markup = parseViewMarkup(line);
        if (markup !== null) {
          flush(segments, buffer);
          const key = viewKey(markup);
          segments.push({ kind: 'view', markup, key, duplicate: seen.has(key) });
          seen.add(key);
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
function viewItem(data: Record<string, unknown>, key: string): ToolItemView {
  const kind = typeof data.kind === 'string' ? data.kind : '';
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
    result: { blocks: [], isError: false, data },
  };
}

/** 一条视图段 */
function ViewSegmentNode({ markup, viewKey: key, duplicate, pool }: {
  markup: ViewMarkup;
  viewKey: string;
  duplicate: boolean;
  pool: ViewPool;
}): ReactNode {
  if (duplicate) return <p className="vSectionNote">同上</p>;
  const data = buildView(markup, pool);
  if (data === null) {
    if (!warned.has(markup.raw)) {
      warned.add(markup.raw);
      console.warn(`[markup] 视图标记无法合成数据，已降级为提示：${markup.raw}`);
    }
    return <p className="vSectionNote" title={markup.raw}>这部分数据没有随本轮结果一起返回，暂时无法展开。</p>;
  }
  return <ToolResultView item={viewItem(data, key)} />;
}

/** 助手正文：文本与视图交替 */
export function AssistantBody({ blocks, pool, animate = false }: {
  blocks: readonly MessageBlock[];
  pool: ViewPool;
  /** 是否挂文本入场动画 */
  animate?: boolean;
}): ReactNode {
  const seen = new Set<string>();
  const segments = split(blocks, seen);
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === 'view') {
          return (
            <div className="appRow resultBlock" key={`view-${segment.key}-${index}`}>
              <ViewSegmentNode markup={segment.markup} viewKey={segment.key} duplicate={segment.duplicate} pool={pool} />
            </div>
          );
        }
        const text = <Markdown text={segment.text} />;
        return animate
          ? <BlockReveal key={`text-${index}`} container="#app-stage-scroll">{text}</BlockReveal>
          : <Markdown key={`text-${index}`} text={segment.text} />;
      })}
    </>
  );
}
