/**
 * 推荐问题断言
 *
 * 职责：验证批次题库与首屏静态标记。
 * 边界：只检查静态 HTML 与常量，不测交互。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PROMPT_BATCHES, PromptPicker } from './PromptPicker';

describe('PromptPicker', () => {
  it('题库为十批三题且全部唯一', () => {
    const flat = PROMPT_BATCHES.flat();
    expect(PROMPT_BATCHES).toHaveLength(10);
    expect(PROMPT_BATCHES.every(batch => batch.length === 3)).toBe(true);
    expect(flat).toHaveLength(30);
    expect(new Set(flat).size).toBe(30);
    expect(flat[0]).toBe('这季有什么新番值得追？');
    expect(flat[29]).toBe('Bangumi 上有哪些评分两极分化严重的动画？');
  });

  it('默认展开首批并输出三个可操作问题', () => {
    const html = renderToStaticMarkup(<PromptPicker disabled={false} onSend={() => undefined} />);
    expect(html).toContain('class="ideas quick"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('试试这样问');
    expect(html).toContain('换一批');
    expect((html.match(/class="ask"/g) ?? []).length).toBe(3);
    expect((html.match(/class="batchMeasure"/g) ?? []).length).toBe(10);
    expect(html).not.toContain('appPrompt');
    expect(html).not.toContain('<dialog');
  });

  it('不可发送时只禁用问题按钮', () => {
    const html = renderToStaticMarkup(<PromptPicker disabled onSend={() => undefined} />);
    expect((html.match(/class="ask"[^>]*disabled/g) ?? []).length).toBe(3);
    expect((html.match(/ disabled=""/g) ?? []).length).toBe(3);
  });
});
