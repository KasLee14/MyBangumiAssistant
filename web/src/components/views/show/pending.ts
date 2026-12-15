/**
 * 展示标记等待态
 *
 * 职责：识别流式结尾的疑似标记前缀，给出对应的轻提示。
 * 边界：不解析完整标记，解析仍走 show/parse。
 */
import { isShowIntent, type ShowIntent } from '@bgm/contract';

import type { MessageBlock } from '../../../types/protocol';

/** 等待提示：省略号或按意图的文案 */
export type ShowHint =
  { readonly kind: 'dots' } | { readonly kind: 'label'; readonly text: string };

/** 各意图的等待文案 */
const LABELS: Readonly<Record<ShowIntent, string>> = {
  airing: '正在整理放送信息…',
  ranked: '正在整理作品…',
  cast: '正在整理人物信息…',
  staff: '正在整理人物信息…',
  works: '正在整理人物信息…',
  episodes: '正在整理章节…',
  archive: '正在整理内容…',
  comments: '正在整理评论…',
  collections: '正在整理收藏…',
  entities: '正在整理内容…',
  releases: '正在整理资源…'
};

/** 取意图的等待文案 */
export function showHintLabel(intent: ShowIntent): string {
  return LABELS[intent];
}

/** 结尾可能是标记开头的片段 */
const PARTIAL = /(?:\[\[(?:s(?:h(?:o(?:w)?)?)?)?|\[)$/u;

/** 取标记里的意图名 */
const INTENT = /^\[\[show:([a-z-]*)/u;

/** 判断前缀是否落在代码里 */
function insideCode(text: string, offset: number): boolean {
  let fenced = false;
  for (const line of text.slice(0, offset).split('\n')) {
    if (line.trimStart().startsWith('```')) fenced = !fenced;
  }
  if (fenced) return true;
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
  const line = text.slice(lineStart, offset);
  let ticks = 0;
  for (const char of line) if (char === '`') ticks += 1;
  return ticks % 2 === 1;
}

/** 把流式结尾的疑似标记从前缀处截掉，并给出等待提示 */
export function maskPendingShow(
  blocks: readonly MessageBlock[],
  streaming: boolean
): { blocks: readonly MessageBlock[]; hint: ShowHint | null } {
  const last = blocks[blocks.length - 1];
  if (last?.type !== 'text') return { blocks, hint: null };
  const text = last.text;
  const marker = text.lastIndexOf('[[show:');
  if (marker >= 0 && !text.slice(marker).includes(']]')) {
    if (insideCode(text, marker)) return { blocks, hint: null };
    if (!streaming) {
      const next = [...blocks];
      next[next.length - 1] = { type: 'text', text: text.slice(0, marker) };
      return { blocks: next, hint: null };
    }
    const intent = INTENT.exec(text.slice(marker))?.[1] ?? '';
    const hint: ShowHint = isShowIntent(intent)
      ? { kind: 'label', text: showHintLabel(intent) }
      : { kind: 'dots' };
    const next = [...blocks];
    next[next.length - 1] = { type: 'text', text: text.slice(0, marker) };
    return { blocks: next, hint };
  }
  if (!streaming) return { blocks, hint: null };
  const partial = PARTIAL.exec(text);
  if (partial === null) return { blocks, hint: null };
  if (insideCode(text, partial.index)) return { blocks, hint: null };
  const next = [...blocks];
  next[next.length - 1] = { type: 'text', text: text.slice(0, partial.index) };
  return { blocks: next, hint: { kind: 'dots' } };
}
