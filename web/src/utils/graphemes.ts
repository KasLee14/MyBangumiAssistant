/**
 * 可见字符切分
 *
 * 职责：按字素取下一个可见字符，供逐字输出使用。
 * 边界：不改文本内容，只判断从哪里断开。
 */

/** 带字素切分能力的 Intl 子集 */
interface GraphemeIntl {
  /** 构造切分器 */
  Segmenter: new (
    locale: string,
    options: { granularity: 'grapheme' }
  ) => { segment(input: string): Iterable<{ segment: string }> };
}

/** 支持时的切分器；不支持时退回码点切分 */
const segmenter = (() => {
  const intl = Intl as unknown as Partial<GraphemeIntl>;
  if (typeof intl.Segmenter !== 'function') return null;
  return new intl.Segmenter('zh', { granularity: 'grapheme' });
})();

/** 取第一个可见字符 */
export function firstGrapheme(text: string): string {
  if (text === '') return '';
  if (segmenter === null) {
    const [first] = Array.from(text);
    return first ?? '';
  }
  for (const part of segmenter.segment(text)) return part.segment;
  return '';
}

/** 从偏移处取下一个可见字符及其长度 */
export function graphemeAt(text: string, offset: number): string {
  if (offset >= text.length) return '';
  const window = text.slice(offset, offset + 96);
  return firstGrapheme(window);
}

/** 取最后一个可见字符 */
export function lastGrapheme(text: string): string {
  if (text === '') return '';
  if (segmenter === null) {
    const parts = Array.from(text);
    return parts[parts.length - 1] ?? '';
  }
  let last = '';
  for (const part of segmenter.segment(text)) last = part.segment;
  return last;
}

/** 按可见字符切分整段 */
export function splitGraphemes(text: string): string[] {
  if (segmenter === null) return Array.from(text);
  const parts: string[] = [];
  for (const part of segmenter.segment(text)) parts.push(part.segment);
  return parts;
}
