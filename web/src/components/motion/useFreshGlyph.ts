/**
 * 末字高亮
 *
 * 职责：把刚出现的可见字符标成浅一档，形成落字过渡。
 * 边界：只登记 CSS 高亮，不改文本节点。
 */
import { useLayoutEffect, type RefObject } from 'react';

import { lastGrapheme } from '../../utils/graphemes';

/** 高亮名 */
const NAME = 'freshGlyph';

/** 浏览器高亮注册表 */
interface HighlightRegistry {
  /** 登记一段高亮 */
  set(name: string, highlight: unknown): void;
  /** 删除一段高亮 */
  delete(name: string): void;
}

/** 高亮构造器 */
type HighlightCtor = new (range: Range) => unknown;

/** 取高亮注册表；不支持时返回 null */
function registry(): HighlightRegistry | null {
  const css = CSS as unknown as { highlights?: HighlightRegistry };
  return css.highlights ?? null;
}

/** 取高亮构造器；不支持时返回 null */
function constructorOf(): HighlightCtor | null {
  const ctor = (window as unknown as { Highlight?: HighlightCtor }).Highlight;
  return ctor ?? null;
}

/** 找到作用域里最后一个文本节点 */
function lastTextNode(scope: HTMLElement): Text | null {
  const blocks = scope.querySelectorAll<HTMLElement>('.markdown');
  const block = blocks[blocks.length - 1];
  if (block === undefined) return null;
  let node: Node = block;
  while (node.lastChild !== null) node = node.lastChild;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node as Text;
    return text.length > 0 ? text : null;
  }
  return null;
}

/** 维护末字高亮 */
export function useFreshGlyph(
  scope: RefObject<HTMLElement | null>,
  active: boolean,
  tick: unknown
): void {
  useLayoutEffect(() => {
    const highlight = registry();
    const Highlight = constructorOf();
    if (highlight === null || Highlight === null) return;
    if (!active) {
      highlight.delete(NAME);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = scope.current === null ? null : lastTextNode(scope.current);
    if (node === null) {
      highlight.delete(NAME);
      return;
    }
    const glyph = lastGrapheme(node.data);
    if (glyph === '') return;
    const range = new Range();
    range.setStart(node, node.length - glyph.length);
    range.setEnd(node, node.length);
    highlight.set(NAME, new Highlight(range));
  }, [scope, active, tick]);
}
