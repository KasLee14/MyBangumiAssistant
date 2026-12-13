/**
 * 逐字推进断言
 *
 * 职责：断言逐字输出只切整字素，且按预算推进。
 * 边界：只测纯函数，不驱动 rAF。
 */
import { describe, expect, it } from 'vitest';

import type { MessageBlock } from '../types/protocol';
import { advanceFrame, backlogOf, hasCaughtUp } from './pacing';

/** 造一个文本块 */
function text(source: string): MessageBlock[] {
  return [{ type: 'text', text: source }];
}

/** 已显示的空文本块 */
const EMPTY: MessageBlock[] = [{ type: 'text', text: '' }];

/** 取首块的文本 */
function shown(blocks: MessageBlock[] | null): string {
  const first = blocks?.[0];
  return first?.type === 'text' ? first.text : '';
}

/** 推进若干次并取最终文本 */
function advanceTimes(target: MessageBlock[], times: number): string {
  let current = EMPTY;
  for (let index = 0; index < times; index += 1) {
    current = advanceFrame(target, current, 1) ?? current;
  }
  return shown(current);
}

describe('advanceFrame', () => {
  it('等长修订和缩短正文不会卡在旧内容', () => {
    expect(shown(advanceFrame(text('正确'), text('错误'), 1))).toBe('正确');
    expect(shown(advanceFrame(text('短'), text('较长'), 1))).toBe('短');
  });

  it('每次只推进一个可见字符', () => {
    const target = text('动画推荐');
    expect(advanceTimes(target, 1)).toBe('动');
    expect(advanceTimes(target, 3)).toBe('动画推');
  });

  it('不拆开组合 emoji 与代理对', () => {
    const target = text('👍🏽好');
    expect(advanceTimes(target, 1)).toBe('👍🏽');
    expect(advanceTimes(target, 2)).toBe('👍🏽好');
    const family = text('👨‍👩‍👧看');
    expect(advanceTimes(family, 1)).toBe('👨‍👩‍👧');
  });

  it('预算不足时不推进', () => {
    expect(advanceFrame(text('abc'), EMPTY, 0)).toBeNull();
  });

  it('积压过久时直接补齐', () => {
    const long = text('字'.repeat(4200));
    expect(advanceFrame(long, EMPTY, 1)).toBe(long);
  });

  it('已追上目标时不再变化', () => {
    const target = text('完成');
    expect(hasCaughtUp(target, target)).toBe(true);
    expect(advanceFrame(target, target, 1)).toBeNull();
  });

  it('积压字数按最后一个文本块计算', () => {
    expect(backlogOf(text('abcd'), text('ab'))).toBe(2);
  });
});
