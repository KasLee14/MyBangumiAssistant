/**
 * 流式正文摊平
 *
 * 职责：按时间逐字推进流式正文的显示。
 * 边界：只决定显示节奏，不改权威正文。
 */
import { useEffect } from 'react';
import { useStore } from 'react-redux';

import type { MessageBlock } from '../types/protocol';
import { graphemeAt } from '../utils/graphemes';
import { pacedDone, pacedUpdated } from './actions';
import type { AppAction } from './actions';
import type { RootState } from './create';
import { useAppDispatch, useAppSelector } from './hooks';

/** 常规每字间隔，单位毫秒 */
const MS_PER_GLYPH = 32;
/** 积压较多时的每字间隔 */
const MS_PER_GLYPH_FAST = 16;
/** 积压很多时的每字间隔 */
const MS_PER_GLYPH_RUSH = 8;
/** 积压超过此字数开始加速 */
const CATCHUP_THRESHOLD = 400;
/** 积压超过此字数全速收敛 */
const RUSH_THRESHOLD = 1200;
/** 积压超过此字数直接补齐 */
const MAX_BACKLOG = 4000;
/** 单帧最多推进的可见字符数 */
const MAX_GLYPHS_PER_FRAME = 1;

/** 替换最后一个文本块 */
function withText(blocks: MessageBlock[], text: string): MessageBlock[] {
  const next = [...blocks];
  next[next.length - 1] = { type: 'text', text };
  return next;
}

/** 已显示正文相对目标的积压字数 */
export function backlogOf(target: MessageBlock[], displayed: MessageBlock[]): number {
  const real = target[target.length - 1];
  const shown = displayed[displayed.length - 1];
  if (real === undefined || shown === undefined) return 0;
  if (real.type !== 'text' || shown.type !== 'text') return 0;
  return Math.max(0, real.text.length - shown.text.length);
}

/** 推进一帧显示；无进展返回 null */
export function advanceFrame(
  target: MessageBlock[],
  displayed: MessageBlock[],
  budget: number
): MessageBlock[] | null {
  if (target === displayed) return null;
  if (target.length === displayed.length + 1) {
    for (let cursor = 0; cursor < displayed.length; cursor += 1) {
      if (target[cursor] !== displayed[cursor]) return target;
    }
    const extra = target[target.length - 1];
    return extra?.type === 'text' ? [...displayed, { type: 'text', text: '' }] : target;
  }
  if (target.length !== displayed.length) return target;
  const index = target.length - 1;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (target[cursor] !== displayed[cursor]) return target;
  }
  const real = target[index];
  const shown = displayed[index];
  if (real === undefined || shown === undefined) return null;
  if (real.type !== 'text' || shown.type !== 'text') return target;
  const backlog = real.text.length - shown.text.length;
  if (backlog <= 0) return real.text === shown.text ? null : target;
  if (backlog > MAX_BACKLOG) return target;
  if (budget < 1) return null;
  if (!real.text.startsWith(shown.text)) return target;
  const next = graphemeAt(real.text, shown.text.length);
  if (next === '') return target;
  return withText(displayed, shown.text + next);
}

/** 判断是否已追上目标 */
export function hasCaughtUp(target: MessageBlock[], displayed: MessageBlock[]): boolean {
  if (target.length !== displayed.length) return false;
  for (let index = 0; index < target.length; index += 1) {
    const expected = target[index];
    const actual = displayed[index];
    if (expected === actual) continue;
    if (expected === undefined || actual === undefined) return false;
    if (expected.type !== 'text' || actual.type !== 'text') return false;
    if (expected.text !== actual.text) return false;
  }
  return true;
}

/** 按积压字数取每字间隔 */
function paceOf(backlog: number): number {
  if (backlog > RUSH_THRESHOLD) return MS_PER_GLYPH_RUSH;
  if (backlog > CATCHUP_THRESHOLD) return MS_PER_GLYPH_FAST;
  return MS_PER_GLYPH;
}

/** 挂载摊平推进器 */
export function usePacing(): void {
  const dispatch = useAppDispatch();
  const active = useAppSelector(
    ({ stream }) => stream.pacedTarget.length > 0 || stream.displayedContent.length > 0
  );
  const store = useStore<RootState, AppAction>();
  useEffect(() => {
    if (!active) return;
    let handle = 0;
    let last = performance.now();
    let carry = 0;
    /** 回到前台时补齐积压，避免长时间追字 */
    const onVisible = (): void => {
      if (document.hidden) return;
      last = performance.now();
      carry = 0;
      const { pacedTarget, displayedContent } = store.getState().stream;
      if (backlogOf(pacedTarget, displayedContent) > 600) dispatch(pacedUpdated(pacedTarget));
    };
    function step(): void {
      handle = requestAnimationFrame(step);
      const now = performance.now();
      const { liveContent, pacedTarget, displayedContent } = store.getState().stream;
      const pace = paceOf(backlogOf(pacedTarget, displayedContent));
      const want = (now - last) / pace + carry;
      last = now;
      const budget = Math.min(MAX_GLYPHS_PER_FRAME, Math.floor(want));
      carry = Math.min(1, Math.max(0, want - Math.floor(want)));
      const next = advanceFrame(pacedTarget, displayedContent, budget);
      if (next !== null) {
        dispatch(pacedUpdated(next));
        return;
      }
      if (liveContent.length === 0 && hasCaughtUp(pacedTarget, displayedContent))
        dispatch(pacedDone());
    }
    document.addEventListener('visibilitychange', onVisible);
    handle = requestAnimationFrame(step);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      cancelAnimationFrame(handle);
    };
  }, [active, dispatch, store]);
}
