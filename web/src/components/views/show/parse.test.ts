/**
 * 展示标记解析断言
 *
 * 职责：断言行内代码里的示例标记不被当作真实组件。
 * 边界：只测纯解析，不渲染。
 */
import { describe, expect, it } from 'vitest';

import { splitShowLine } from './parse';

describe('splitShowLine', () => {
  it('行内代码里的标记按普通文本保留', () => {
    const line = '行内 `[[show:ranked|subjects=405785]]` 示例';
    expect(splitShowLine(line)).toEqual([{ kind: 'text', text: line }]);
  });

  it('成对反引号之外的标记照常解析', () => {
    const pieces = splitShowLine(
      '前 `[[show:ranked|subjects=1]]` 后 [[show:ranked|subjects=405785]]'
    );
    expect(pieces?.map(piece => piece.kind)).toEqual(['text', 'show']);
    expect(pieces?.[0]).toEqual({
      kind: 'text',
      text: '前 `[[show:ranked|subjects=1]]` 后 '
    });
    expect(pieces?.[1]?.kind === 'show' && pieces[1].block.params.subjects).toBe('405785');
  });

  it('未闭合反引号不改变后续标记', () => {
    const pieces = splitShowLine('前 ` 后 [[show:ranked|subjects=405785]]');
    expect(pieces?.map(piece => piece.kind)).toEqual(['text', 'show']);
  });
});
