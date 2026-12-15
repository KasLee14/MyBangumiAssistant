/**
 * 展示标记等待态断言
 *
 * 职责：断言疑似前缀被截住，普通方括号与代码内容保持原样。
 * 边界：只测纯函数，不渲染组件。
 */
import { describe, expect, it } from 'vitest';

import type { MessageBlock } from '../../../types/protocol';
import { maskPendingShow } from './pending';

/** 造一个文本块 */
function text(source: string): MessageBlock[] {
  return [{ type: 'text', text: source }];
}

/** 取截断后的正文 */
function kept(blocks: readonly MessageBlock[]): string {
  const first = blocks[0];
  return first?.type === 'text' ? first.text : '';
}

describe('maskPendingShow', () => {
  it('流式中截住单个方括号并给出省略提示', () => {
    const result = maskPendingShow(text('今天是 ['), true);
    expect(kept(result.blocks)).toBe('今天是 ');
    expect(result.hint).toEqual({ kind: 'dots' });
  });

  it('逐段增长的标记前缀都留在视觉之外', () => {
    for (const tail of ['[', '[[', '[[s', '[[sh', '[[sho', '[[show', '[[show:']) {
      expect(maskPendingShow(text(`前文${tail}`), true).hint).toEqual({ kind: 'dots' });
    }
  });

  it('确认意图后换成对应的等待文案', () => {
    const result = maskPendingShow(text('推荐[[show:ranked|subjects=405785,328609'), true);
    expect(kept(result.blocks)).toBe('推荐');
    expect(result.hint).toEqual({ kind: 'label', text: '正在整理作品…' });
    expect(maskPendingShow(text('[[show:comments|subject=1'), true).hint).toEqual({
      kind: 'label',
      text: '正在整理评论…'
    });
    expect(maskPendingShow(text('[[show:airing|weekday=4'), true).hint).toEqual({
      kind: 'label',
      text: '正在整理放送信息…'
    });
  });

  it('完整标记原样留给解析，不截断也不提示', () => {
    expect(maskPendingShow(text('[[show:ranked|subjects=1]]'), true)).toEqual({
      blocks: text('[[show:ranked|subjects=1]]'),
      hint: null
    });
  });

  it('普通方括号、数组与链接不当作标记', () => {
    for (const source of [
      '今天是 [周六]，明天是 [周日]。',
      '数组为 [1, 2, 3]。',
      '这里有一个 [番剧列表](https://bgm.tv)。',
      '单独的符号 [ 和 ] 也应该正常显示。'
    ]) {
      expect(maskPendingShow(text(source), true)).toEqual({ blocks: text(source), hint: null });
    }
  });

  it('代码块与行内代码里的方括号不触发等待', () => {
    expect(maskPendingShow(text('```\n['), true).hint).toBeNull();
    expect(maskPendingShow(text('`['), true).hint).toBeNull();
    expect(maskPendingShow(text('`[[show:rank`'), true).hint).toBeNull();
  });

  it('流式结束后丢掉半截协议，不把原文露给用户', () => {
    const result = maskPendingShow(text('前文[[show:ranked|subjects=1'), false);
    expect(kept(result.blocks)).toBe('前文');
    expect(result.hint).toBeNull();
  });

  it('流式结束后普通方括号照常保留', () => {
    expect(maskPendingShow(text('孤立的 ['), false)).toEqual({
      blocks: text('孤立的 ['),
      hint: null
    });
    expect(maskPendingShow(text('[[example]]'), false)).toEqual({
      blocks: text('[[example]]'),
      hint: null
    });
  });
});
