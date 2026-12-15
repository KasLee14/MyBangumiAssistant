/**
 * 正文裁重
 *
 * 职责：算出正文里与已展示组件重复的名单行，交给渲染层整行丢弃。
 * 边界：只按实体名与字段词判定；不改其余文本，不做语义理解。
 */

/** 评价与因果用词：命中即保留该行 */
const JUDGEMENT =
  /[是为比最更却但反而因为所以只有没有不如超过低于高于值得建议原因导致说明表明意味着如果假如]/u;

/** 列表行前缀 */
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/u;

/** 组件已展示的字段词与数字 */
const SHOWN_FIELD =
  /评分人数|人评分|评分|排名|名次|声优|CV|主角|配角|类型|日期|放送|第\s*\d+\s*[话集季卷]|\d+(?:\.\d+)?\s*分|\d[\d,]*\s*人|\d{4}\s*[-/年.]\s*\d{1,2}(?:\s*[-/月.]\s*\d{1,2})?/gu;

/** 连接符与装饰 */
const DECORATION = /[\s\-—–~·、,，:：;；/|+＋()（）[\]【】"'“”‘’《》<>#*]/gu;

/** 括号注释：里面通常是补充说明，不参与判定 */
const PAREN = /[（(][^）)]*[）)]/gu;

/** 能否作为名单行处理：列表项，或短句且不带句末标点 */
function eligible(line: string): boolean {
  if (LIST_ITEM.test(line)) return true;
  return line.trim().length <= 40 && !/[。！？]/u.test(line);
}

/** 去掉名字、字段与装饰后还剩多少内容 */
function residue(line: string, names: readonly string[]): string {
  let text = line;
  for (const name of names) text = text.split(name).join(' ');
  text = text.replace(PAREN, ' ').replace(SHOWN_FIELD, ' ');
  return text.replace(DECORATION, '');
}

/** 裁掉重复名单行：这些行只由组件已展示的名字与字段组成 */
export function pruneRepeatedLines(
  text: string,
  names: readonly string[]
): { text: string; dropped: readonly string[] } {
  if (names.length === 0) return { text, dropped: [] };
  const dropped: string[] = [];
  const kept: string[] = [];
  for (const line of text.split('\n')) {
    if (!eligible(line) || JUDGEMENT.test(line)) {
      kept.push(line);
      continue;
    }
    if (!names.some(name => line.includes(name))) {
      kept.push(line);
      continue;
    }
    if (residue(line, names) !== '') {
      kept.push(line);
      continue;
    }
    dropped.push(line.trim());
  }
  if (dropped.length === 0) return { text, dropped };
  return { text: kept.join('\n').replace(/^\n+|\n+$/gu, ''), dropped };
}
