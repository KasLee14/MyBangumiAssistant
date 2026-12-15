/**
 * 助手正文列表断言
 *
 * 职责：验证空行、切换列表和展示标记前后的编号。
 * 边界：只检查静态 HTML，不取远端数据。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { buildPool } from '../views/pool';
import { AssistantBody } from './AssistantBody';

/** 渲染单条助手消息 */
function renderBody(text: string, streaming = false): string {
  return renderToStaticMarkup(
    <AssistantBody blocks={[{ type: 'text', text }]} pool={buildPool([])} streaming={streaming} />
  );
}

describe('助手正文列表', () => {
  it('空行保留同一列表，切换类型或遇到正文时分段', () => {
    const html = renderBody('1. 先看\n\n2. 再看\n- 特点\n\n- 差异\n总结\n1. 另起');
    expect(html).toContain('<ol start="1"><li>先看</li><li>再看</li></ol>');
    expect(html).toContain('<ul><li>特点</li><li>差异</li></ul>');
    expect(html).toContain('<p>总结</p><ol start="1"><li>另起</li></ol>');
  });

  it('展示标记切段后沿用显式编号，流式末尾不显示孤立编号', () => {
    const html = renderBody('1. 先看 [[show:ranked|subjects=1424]]\n2. 再看\n3. ', true);
    expect(html).toContain('resultBlock');
    expect(html).toContain('<ol start="2"><li>再看</li></ol>');
    expect(html).not.toContain('3.');
  });
});
