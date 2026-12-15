/**
 * 收尾提示行断言
 *
 * 职责：断言错误语气用 SVG 感叹号，且按钮按条件出现。
 * 边界：只比静态标记，不测布局与交互。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { RecoveryRow } from './RecoveryRow';

describe('RecoveryRow', () => {
  it('错误语气用 SVG 感叹号，不依赖文本字形', () => {
    const html = renderToStaticMarkup(<RecoveryRow text="这一轮没有完成。" tone="error" />);
    expect(html).toContain('class="appRecoveryAlertIcon"');
    expect(html).toContain('viewBox="0 0 10 10"');
    expect(html).not.toContain('appRecoveryGlyph');
  });

  it('中性语气不放感叹号，只有传入回调才出按钮', () => {
    const plain = renderToStaticMarkup(<RecoveryRow text="已停止，内容已保留。" />);
    expect(plain).not.toContain('appRecoveryAlertIcon');
    expect(plain).not.toContain('appRecoveryAction');

    const withAction = renderToStaticMarkup(
      <RecoveryRow text="已停止，内容已保留。" actionLabel="重新提问" onAction={() => undefined} />
    );
    expect(withAction).toContain('appRecoveryAction');
    expect(withAction).toContain('重新提问');
  });
});
