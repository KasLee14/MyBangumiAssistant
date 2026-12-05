/**
 * 流式正文摊平
 *
 * 职责：按时间逐字推进流式正文的显示。
 * 边界：只决定显示节奏，不改权威正文。
 */
import { useEffect } from 'react';
import { useStore } from 'react-redux';
import type { MessageBlock } from '../types/protocol';
import { pacedDone, pacedUpdated } from './actions';
import type { AppAction } from './actions';
import { useAppDispatch } from './hooks';
import type { AppStore, RootState } from './create';

/** 每个字的显示间隔 */
const MS_PER_CHAR = 1000 / 60;
/** 积压超过此字数开始加速 */
const CATCHUP_THRESHOLD = 1200;
/** 加速收敛的帧数预算 */
const CATCHUP_FRAMES = 120;
/** 单帧吐字上限 */
const MAX_CHARS_PER_FRAME = 8;
/** 积压超过此字数直接补齐 */
const MAX_BACKLOG = 3000;

/** 替换最后一个文本块 */
function withText(blocks: MessageBlock[], text: string): MessageBlock[] {
  const next = [...blocks];
  next[next.length - 1] = { type: 'text', text };
  return next;
}

/** 推进一帧显示；无进展返回 null */
export function advanceFrame(target: MessageBlock[], displayed: MessageBlock[], budget: number): MessageBlock[] | null {
  if (target === displayed) return null;
  if (target.length === displayed.length + 1) {
    for (let cursor = 0; cursor < displayed.length; cursor += 1) {
      if (target[cursor] !== displayed[cursor]) return target;
    }
    const extra = target[target.length - 1];
    return extra !== undefined && extra.type === 'text'
      ? [...displayed, { type: 'text', text: '' }]
      : target;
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
  if (backlog <= 0) return null;
  if (backlog > MAX_BACKLOG) return target;
  const catchup = backlog > CATCHUP_THRESHOLD
    ? Math.ceil((backlog - CATCHUP_THRESHOLD) / CATCHUP_FRAMES)
    : 0;
  const step = Math.min(MAX_CHARS_PER_FRAME, budget + catchup);
  if (step <= 0) return null;
  return withText(displayed, real.text.slice(0, shown.text.length + step));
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

/** 挂载摊平推进器 */
export function usePacing(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState, AppAction>() as AppStore;
  useEffect(() => {
    let handle = 0;
    let last = performance.now();
    let carry = 0;
    function step(): void {
      handle = requestAnimationFrame(step);
      const now = performance.now();
      const want = (now - last) / MS_PER_CHAR + carry;
      last = now;
      const budget = Math.max(0, Math.floor(want));
      carry = want - budget;
      const { liveContent, pacedTarget, displayedContent } = store.getState().stream;
      const next = advanceFrame(pacedTarget, displayedContent, budget);
      if (next !== null) {
        dispatch(pacedUpdated(next));
        return;
      }
      if (liveContent.length === 0 && hasCaughtUp(pacedTarget, displayedContent)) dispatch(pacedDone());
    }
    handle = requestAnimationFrame(step);
    return () => cancelAnimationFrame(handle);
  }, [dispatch, store]);
}
