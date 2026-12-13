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

/** 常规每个字素的时间预算，单位毫秒 */
const MS_PER_GLYPH = 8;
/** 积压追赶的时间尺度：积压越多，单帧推进越快 */
const CATCHUP_SCALE_MS = 42;
/** 流式结束后补齐剩余正文的时间预算 */
const TAIL_BUDGET_MS = 80;
/** 单帧计入的最大间隔，避免后台恢复时一次补太多 */
const MAX_FRAME_MS = 40;
/** 积压超过此字数直接补齐 */
const MAX_BACKLOG = 4000;

/** 展示标记的开头 */
const SHOW_PREFIX = '[[show:';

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

/** 从某个偏移起取下一个完整单位：完整展示标记算一个单位 */
function unitAt(text: string, offset: number): number {
  if (text.startsWith(SHOW_PREFIX, offset)) {
    const end = text.indexOf(']]', offset + SHOW_PREFIX.length);
    if (end >= 0) return end + 2 - offset;
  }
  const glyph = graphemeAt(text, offset);
  return glyph === '' ? 0 : glyph.length;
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
  let offset = shown.text.length;
  let taken = 0;
  while (taken < budget && offset < real.text.length) {
    const size = unitAt(real.text, offset);
    if (size === 0) break;
    offset += size;
    taken += 1;
  }
  if (taken === 0) return null;
  return withText(displayed, real.text.slice(0, offset));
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
  const active = useAppSelector(
    ({ stream }) => stream.pacedTarget.length > 0 || stream.displayedContent.length > 0
  );
  const store = useStore<RootState, AppAction>();
  useEffect(() => {
    if (!active) return;
    let handle = 0;
    let last = performance.now();
    let carry = 0;
    let deadline = 0;
    /** 回到前台时补齐积压，避免长时间追字 */
    const onVisible = (): void => {
      if (document.hidden) return;
      last = performance.now();
      carry = 0;
      deadline = 0;
      const { pacedTarget, displayedContent } = store.getState().stream;
      if (backlogOf(pacedTarget, displayedContent) > 600) dispatch(pacedUpdated(pacedTarget));
    };
    function step(): void {
      handle = requestAnimationFrame(step);
      const now = performance.now();
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      const { liveContent, pacedTarget, displayedContent } = store.getState().stream;
      const backlog = backlogOf(pacedTarget, displayedContent);
      const ended = liveContent.length === 0;
      let budget = 0;
      if (backlog === 0) {
        carry = 0;
        deadline = 0;
      } else if (ended) {
        if (deadline === 0) deadline = now + TAIL_BUDGET_MS;
        budget = Math.ceil((backlog * dt) / Math.max(dt, deadline - now + dt));
      } else {
        deadline = 0;
        carry += dt * Math.max(1 / MS_PER_GLYPH, backlog / CATCHUP_SCALE_MS);
        budget = Math.floor(carry);
        carry -= budget;
      }
      const next = advanceFrame(pacedTarget, displayedContent, budget);
      if (next !== null) {
        dispatch(pacedUpdated(next));
        return;
      }
      if (ended && hasCaughtUp(pacedTarget, displayedContent)) dispatch(pacedDone());
    }
    document.addEventListener('visibilitychange', onVisible);
    handle = requestAnimationFrame(step);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      cancelAnimationFrame(handle);
    };
  }, [active, dispatch, store]);
}
