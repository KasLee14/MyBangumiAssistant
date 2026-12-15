/**
 * 轻量 Markdown 渲染
 *
 * 职责：解析段落、标题、列表、表格与行内标记。
 * 边界：不做语法高亮，也不注入 HTML。
 */
import { memo, type CSSProperties, type ReactNode } from 'react';

/** 行内标记正则 */
const INLINE =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+)/g;

/** 表格分隔行正则 */
const DELIMITER_ROW = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** 水平分隔线正则 */
const THEMATIC_BREAK = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;

/** 统计子串出现次数 */
function countOf(text: string, token: string): number {
  return text.split(token).length - 1;
}

/** 去掉流式尾部未闭合的行内标记，避免先看到控制符 */
function trimDangling(text: string): string {
  let source = text;
  const fences = countOf(source, '```');
  if (fences % 2 === 1) return source;
  if (countOf(source, '**') % 2 === 1) {
    const at = source.lastIndexOf('**');
    source = source.slice(0, at) + source.slice(at + 2);
  }
  const ticks = countOf(source, '`') - fences * 3;
  if (ticks % 2 === 1) {
    const at = source.lastIndexOf('`');
    source = source.slice(0, at) + source.slice(at + 1);
  }
  const open = source.lastIndexOf('[');
  const close = source.lastIndexOf(']');
  if (open > close && open >= 0) source = source.slice(0, open);
  const lineStart = source.lastIndexOf('\n') + 1;
  const tail = source.slice(lineStart);
  if (/^\s{0,3}(?:#{1,4}|[-*+>]|\d{1,9}\.)\s*$/.test(tail)) source = source.slice(0, lineStart);
  return source;
}

/** 单元格对齐 */
type Align = 'left' | 'center' | 'right';

/** 是否像表格行 */
function looksLikeTableRow(line: string): boolean {
  return line.includes('|');
}

/** 按竖线切分单元格 */
function splitCells(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map(cell => cell.trim());
}

/** 解析对齐方式 */
function parseAlign(cell: string): Align | undefined {
  const trimmed = cell.trim();
  const left = trimmed.startsWith(':');
  const right = trimmed.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return undefined;
}

/** 渲染行内标记 */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  INLINE.lastIndex = 0;
  let match = INLINE.exec(text);
  while (match !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith('**')) nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`')) nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    else if (token.startsWith('[')) {
      const parts = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      nodes.push(
        parts ? (
          <a key={key} href={parts[2]} target="_blank" rel="noreferrer noopener">
            {parts[1]}
          </a>
        ) : (
          <span key={key}>{token}</span>
        )
      );
    } else
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noreferrer noopener">
          {token}
        </a>
      );
    last = match.index + token.length;
    match = INLINE.exec(text);
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** 一个块 */
interface Block {
  /** 块类型 */
  kind: 'paragraph' | 'heading' | 'list' | 'code' | 'quote' | 'table' | 'divider';
  /** 标题层级 */
  level?: number;
  /** 卡片切段后保留有序列表起始编号 */
  start?: number | undefined;
  /** 行文本 */
  lines: string[];
  /** 代码语言标记 */
  lang?: string;
}

/** 解析成块序列 */
function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.split('\n');
  let current: Block | null = null;
  let openFence = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const fence = /^\s*```\s*([A-Za-z0-9+#._-]*)/.exec(line);
    if (fence !== null) {
      if (openFence && current?.kind === 'code') {
        blocks.push(current);
        current = null;
        openFence = false;
        continue;
      }
      if (current) {
        blocks.push(current);
        current = null;
      }
      current = { kind: 'code', lines: [], lang: fence[1] ?? '' };
      openFence = true;
      continue;
    }
    if (openFence) {
      current?.lines.push(line);
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      blocks.push({ kind: 'heading', level: heading[1]!.length, lines: [heading[2]!] });
      continue;
    }
    const next = lines[index + 1];
    if (next !== undefined && looksLikeTableRow(line) && DELIMITER_ROW.test(next)) {
      const head = splitCells(line);
      const delimiter = splitCells(next);
      if (head.length > 0 && head.length === delimiter.length) {
        if (current) {
          blocks.push(current);
          current = null;
        }
        const table: Block = { kind: 'table', lines: [line, next] };
        let cursor = index + 2;
        while (cursor < lines.length) {
          const row = lines[cursor] ?? '';
          if (!row.trim() || !looksLikeTableRow(row)) break;
          table.lines.push(row);
          cursor += 1;
        }
        blocks.push(table);
        index = cursor - 1;
        continue;
      }
    }
    if (THEMATIC_BREAK.test(line)) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      blocks.push({ kind: 'divider', lines: [] });
      continue;
    }
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote) {
      if (current?.kind !== 'quote') {
        if (current) blocks.push(current);
        current = { kind: 'quote', lines: [] };
      }
      current.lines.push(quote[1]!);
      continue;
    }
    const bullet = /^\s*(?:[-*]|(\d{1,9})\.)\s+(.*)$/.exec(line);
    if (bullet) {
      const start = bullet[1] === undefined ? undefined : Number(bullet[1]);
      if (current?.kind !== 'list' || (current.start === undefined) !== (start === undefined)) {
        if (current) blocks.push(current);
        current = { kind: 'list', start, lines: [] };
      }
      current.lines.push(bullet[2]!);
      continue;
    }
    if (!line.trim()) {
      if (current?.kind === 'list') continue;
      if (current) {
        blocks.push(current);
        current = null;
      }
      continue;
    }
    if (current?.kind !== 'paragraph') {
      if (current) blocks.push(current);
      current = { kind: 'paragraph', lines: [] };
    }
    current.lines.push(line);
  }
  if (current) blocks.push(current);
  return blocks;
}

/** 对齐样式 */
function alignStyle(align: Align | undefined): CSSProperties | undefined {
  return align === undefined ? undefined : { textAlign: align };
}

/** 渲染表格 */
function renderTable(block: Block, key: string): ReactNode {
  const rows = block.lines.map(splitCells);
  const header = rows[0] ?? [];
  const aligns = (rows[1] ?? []).map(parseAlign);
  const body = rows.slice(2);
  const wide = header.length >= 4;
  return (
    <div className={wide ? 'markdownTableWrap markdownTableWide' : 'markdownTableWrap'} key={key}>
      <table>
        <thead>
          <tr>
            {header.map((cell, column) => (
              <th key={`${key}-h${column}`} style={alignStyle(aligns[column])}>
                {inline(cell, `${key}-h${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        {body.length > 0 ? (
          <tbody>
            {body.map((row, rowIndex) => (
              <tr key={`${key}-r${rowIndex}`}>
                {header.map((_, column) => (
                  <td key={`${key}-r${rowIndex}-c${column}`} style={alignStyle(aligns[column])}>
                    {inline(row[column] ?? '', `${key}-r${rowIndex}-c${column}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ) : null}
      </table>
    </div>
  );
}

/** Markdown 渲染 */
export const Markdown = memo(function Markdown({
  text,
  streaming = false
}: {
  /** 原始正文 */
  text: string;
  /** 是否仍在逐字输出 */
  streaming?: boolean;
}): ReactNode {
  const blocks = parseBlocks(streaming ? trimDangling(text) : text);
  return (
    <div className="markdown">
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.kind === 'code') {
          return (
            <pre key={key}>
              {block.lang ? <span className="markdownCodeLang">{block.lang}</span> : null}
              <code>{block.lines.join('\n')}</code>
            </pre>
          );
        }
        if (block.kind === 'table') return renderTable(block, key);
        if (block.kind === 'divider') return <hr key={key} />;
        if (block.kind === 'heading') {
          const content = inline(block.lines[0] ?? '', key);
          if (block.level === 1) return <h1 key={key}>{content}</h1>;
          if (block.level === 2) return <h2 key={key}>{content}</h2>;
          if (block.level === 3) return <h3 key={key}>{content}</h3>;
          return <h4 key={key}>{content}</h4>;
        }
        if (block.kind === 'quote') {
          return <blockquote key={key}>{inline(block.lines.join('\n'), key)}</blockquote>;
        }
        if (block.kind === 'list') {
          const items = block.lines.map((line, position) => (
            <li key={`${key}-${position}`}>{inline(line, `${key}-${position}`)}</li>
          ));
          return block.start === undefined ? (
            <ul key={key}>{items}</ul>
          ) : (
            <ol key={key} start={block.start}>
              {items}
            </ol>
          );
        }
        return <p key={key}>{inline(block.lines.join('\n'), key)}</p>;
      })}
    </div>
  );
});
