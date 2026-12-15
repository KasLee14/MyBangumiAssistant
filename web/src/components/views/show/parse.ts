/**
 * 展示标记解析
 *
 * 职责：把正文一行拆成文本与展示块，并按契约校验意图与参数。
 * 边界：不取数、不渲染；取数与形态在 resolve，正文裁剪在 consume。
 */
import { isShowIntent, SHOW_SPECS, type ShowIntent, type ShowParamSpec } from '@bgm/contract';

/** 一条解析后的展示标记 */
export interface ShowBlock {
  /** 意图名 */
  readonly intent: ShowIntent;
  /** 参数：键到规范化后的值 */
  readonly params: Readonly<Record<string, string>>;
  /** 原始标记，降级时用于告警 */
  readonly raw: string;
  /** 去重键：意图加排序后的参数 */
  readonly key: string;
}

/** 一行拆出来的片段：普通文本或展示块 */
export type ShowPiece =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'show'; readonly block: ShowBlock };

/** 标记本体：允许出现在行内，也允许整行只有一个 */
const TOKEN = /\[\[show:([a-z][a-z-]*)(?:\|([^\]]*))?\]\]/gu;

/** 用户名允许的字符 */
const USERNAME = /^[A-Za-z0-9_-]{1,64}$/;

/** 行内代码区间：成对反引号之间的内容不参与标记解析 */
function codeRanges(line: string): (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  let index = 0;
  while (index < line.length) {
    if (line[index] !== '`') {
      index += 1;
      continue;
    }
    let run = 1;
    while (line[index + run] === '`') run += 1;
    const open = index;
    let cursor = index + run;
    let closed = -1;
    while (cursor < line.length) {
      if (line[cursor] !== '`') {
        cursor += 1;
        continue;
      }
      let closeRun = 1;
      while (line[cursor + closeRun] === '`') closeRun += 1;
      if (closeRun === run) {
        closed = cursor;
        break;
      }
      cursor += closeRun;
    }
    if (closed < 0) {
      index = open + run;
      continue;
    }
    ranges.push([open, closed + run]);
    index = closed + run;
  }
  return ranges;
}

/** 按参数形态校验一个值；不合法返回 null */
function acceptValue(spec: ShowParamSpec, value: string): string | null {
  if (spec.form === 'enum') return spec.values?.includes(value) === true ? value : null;
  if (spec.form === 'name') return USERNAME.test(value) ? value : null;
  if (spec.form === 'number') {
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 && number <= 99999 ? String(number) : null;
  }
  if (spec.form === 'releaseIds') {
    const parts = value.split(',').map(part => part.trim());
    const ok =
      parts.length > 0 &&
      parts.every(part => /^[A-Za-z0-9_-]{1,120}$/.test(part)) &&
      new Set(parts).size === parts.length;
    return ok ? parts.join(',') : null;
  }
  const parts = value.split(',').map(part => part.trim());
  const ok = parts.every(part => /^\d+$/.test(part) && Number(part) > 0);
  return ok ? parts.join(',') : null;
}

/** 必填与互斥：规则全部来自 `SHOW_SPECS` 的声明 */
function shaped(intent: ShowIntent, params: Readonly<Record<string, string>>): boolean {
  const spec = SHOW_SPECS[intent];
  for (const item of spec.params) {
    if (item.required && params[item.key] === undefined) return false;
  }
  if (spec.exactlyOne !== undefined) {
    return spec.exactlyOne.filter(key => params[key] !== undefined).length === 1;
  }
  if (spec.atLeastOne !== undefined) {
    return spec.atLeastOne.some(key => params[key] !== undefined);
  }
  return true;
}

/** 解析一个标记本体；意图未知或参数不合法时返回 null */
function parseToken(intent: string, body: string | undefined, raw: string): ShowBlock | null {
  if (!isShowIntent(intent)) return null;
  const specs = SHOW_SPECS[intent].params;
  const params: Record<string, string> = {};
  const text = (body ?? '').trim();
  if (text !== '') {
    for (const pair of text.split('&')) {
      const separator = pair.indexOf('=');
      if (separator <= 0) return null;
      const key = pair.slice(0, separator).trim();
      const spec = specs.find(item => item.key === key);
      if (spec === undefined) return null;
      const value = acceptValue(spec, pair.slice(separator + 1).trim());
      if (value === null) return null;
      params[spec.key] = value;
    }
  }
  if (!shaped(intent, params)) return null;
  const key = `${intent}|${Object.keys(params)
    .sort()
    .map(name => `${name}=${params[name]}`)
    .join(',')}`;
  return { intent, params, raw, key };
}

/** 把一行拆成文本与展示块；非法标记整段丢弃，不把语法漏给用户 */
export function splitShowLine(line: string): ShowPiece[] | null {
  if (!line.includes('[[show:')) return null;
  const code = codeRanges(line);
  const pieces: ShowPiece[] = [];
  let last = 0;
  TOKEN.lastIndex = 0;
  let match = TOKEN.exec(line);
  while (match !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (code.some(([from, to]) => start >= from && start < to)) {
      match = TOKEN.exec(line);
      continue;
    }
    const block = parseToken(match[1] ?? '', match[2], match[0]);
    if (block === null) {
      console.warn(`[show] 展示标记无法解析，已丢弃：${match[0]}`);
    } else {
      if (start > last) pieces.push({ kind: 'text', text: line.slice(last, start) });
      pieces.push({ kind: 'show', block });
    }
    last = end;
    match = TOKEN.exec(line);
  }
  if (last < line.length) pieces.push({ kind: 'text', text: line.slice(last) });
  return pieces;
}
