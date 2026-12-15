/**
 * AGE 页面解析
 *
 * 职责：从搜索页与详情页提取候选、标题和已校验的播放链接。
 * 边界：只读 HTML；不发请求，不拼播放地址。
 */
import { AGE_SITE_ORIGIN, type AgeCandidate } from '@bgm/contract';

/** AGE 站点根地址 */
export const AGE_ORIGIN = AGE_SITE_ORIGIN;

/** 允许的目标路径 */
const DETAIL_PATH = /^\/detail\/(\d{1,12})\/?$/;

/** 允许的播放路径 */
const PLAY_PATH = /^\/play\/(\d{1,12})\/([^/]+)\/([^/]+)\/?$/;

/** 解析后的候选页 */
export interface AgeSearchParse {
  /** 候选条目；按出现顺序且按 AGE ID 去重 */
  items: AgeCandidate[];
  /** 页面结构是否可识别：正常结果或明确空结果 */
  recognized: boolean;
}

/** 解析后的详情页 */
export interface AgeDetailParse {
  /** 展示标题；未识别为空串 */
  title: string;
  /** 第一条具有明确第一集的播放地址；未找到为 null */
  playUrl: string | null;
  /** 页面结构是否可识别 */
  recognized: boolean;
}

/** 节点 */
interface HtmlNode {
  /** 标签名（小写） */
  tag: string;
  /** 属性表 */
  attrs: Record<string, string>;
  /** 子节点 */
  children: (HtmlNode | string)[];
  /** 父节点；根节点为 undefined */
  parent?: HtmlNode;
}

/** 常见命名实体 */
const ENTITY: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  middot: '·',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  times: '×'
};

/** 解码数字与命名实体 */
function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITY[body.toLowerCase()] ?? whole;
  });
}

/** 解析标签属性 */
function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const matched of source.matchAll(pattern)) {
    const name = matched[1]?.toLowerCase();
    if (name === undefined) continue;
    const raw = matched[2] ?? matched[3] ?? matched[4] ?? '';
    attrs[name] = decodeEntities(raw);
  }
  return attrs;
}

/** 空元素 */
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr'
]);

/** 构建一棵容错的标签树 */
function parseTree(html: string): HtmlNode {
  const root: HtmlNode = { tag: '#root', attrs: {}, children: [] };
  const stack: HtmlNode[] = [root];
  const token = /<[^>]*>/g;
  let last = 0;
  let matched = token.exec(html);
  while (matched !== null) {
    if (matched.index > last) {
      const text = decodeEntities(html.slice(last, matched.index));
      if (text !== '') stack[stack.length - 1]!.children.push(text);
    }
    const raw = matched[0];
    last = token.lastIndex;
    if (raw.startsWith('<!--') || raw.startsWith('<!') || raw.startsWith('<?')) {
      matched = token.exec(html);
      continue;
    }
    const close = /^<\s*\/\s*([a-zA-Z][\w:-]*)/.exec(raw);
    if (close !== null) {
      const tag = close[1]!.toLowerCase();
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index]!.tag !== tag) continue;
        stack.length = index;
        break;
      }
      matched = token.exec(html);
      continue;
    }
    const open = /^<\s*([a-zA-Z][\w:-]*)([\s\S]*?)\/?\s*>$/.exec(raw);
    if (open === null) {
      matched = token.exec(html);
      continue;
    }
    const tag = open[1]!.toLowerCase();
    const selfClosing = /\/\s*>$/.test(raw) || VOID_TAGS.has(tag);
    const parent = stack[stack.length - 1]!;
    const node: HtmlNode = { tag, attrs: parseAttributes(open[2] ?? ''), children: [], parent };
    parent.children.push(node);
    if (!selfClosing) stack.push(node);
    if (!selfClosing && (tag === 'script' || tag === 'style')) {
      const closeTag = new RegExp(`</\\s*${tag}\\s*>`, 'ig');
      closeTag.lastIndex = token.lastIndex;
      const closing = closeTag.exec(html);
      const end = closing === null ? html.length : closeTag.lastIndex;
      stack.pop();
      last = end;
      token.lastIndex = end;
    }
    matched = token.exec(html);
  }
  if (last < html.length) {
    const text = decodeEntities(html.slice(last));
    if (text !== '') stack[stack.length - 1]!.children.push(text);
  }
  return root;
}

/** 节点文本：去标签、解码并压平空白 */
function textOf(node: HtmlNode | string): string {
  if (typeof node === 'string') return node;
  const parts: string[] = [];
  for (const child of node.children) {
    const text = textOf(child);
    if (text !== '') parts.push(text);
  }
  return parts.join(' ');
}

/** 压平空白后的节点文本 */
function cleanText(node: HtmlNode | string): string {
  return textOf(node).replace(/\s+/g, ' ').trim();
}

/** 按标签递归查找 */
function findAll(node: HtmlNode, tag: string): HtmlNode[] {
  const found: HtmlNode[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') continue;
    if (child.tag === tag) found.push(child);
    found.push(...findAll(child, tag));
  }
  return found;
}

/** 收集所有链接 */
function linksOf(root: HtmlNode): HtmlNode[] {
  return findAll(root, 'a');
}

/** 把链接地址解析成允许的 AGE 地址 */
export function ageUrlOf(href: string, expected?: { ageId?: string }): URL | null {
  try {
    const url = new URL(href, AGE_ORIGIN);
    if (url.username !== '' || url.password !== '') return null;
    if (url.protocol === 'http:' && url.hostname === 'www.agedm.io') {
      url.protocol = 'https:';
    }
    if (url.protocol !== 'https:' || url.origin !== AGE_ORIGIN) return null;
    if (url.hash !== '') url.hash = '';
    if (expected?.ageId !== undefined && !url.pathname.startsWith(`/play/${expected.ageId}/`)) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

/** 从链接地址提取 AGE 详情 ID */
export function detailIdOf(href: string): string | null {
  const url = ageUrlOf(href);
  if (url === null) return null;
  const matched = DETAIL_PATH.exec(url.pathname);
  return matched?.[1] ?? null;
}

/** 从链接地址提取已校验的播放地址 */
export function playUrlOf(href: string, ageId: string): string | null {
  const url = ageUrlOf(href);
  if (url === null) return null;
  const matched = PLAY_PATH.exec(url.pathname);
  if (matched?.[1] !== ageId) return null;
  return url.href;
}

/** 搜索地址 */
export function ageSearchUrl(keyword: string): string {
  const url = new URL('/search', AGE_ORIGIN);
  url.searchParams.set('query', keyword);
  return url.href;
}

/** 详情地址 */
export function ageDetailUrl(ageId: string): string {
  if (!/^\d{1,12}$/.test(ageId)) throw new Error('invalid age id');
  return new URL(`/detail/${ageId}`, AGE_ORIGIN).href;
}

/** 是否为验证或访问限制页面 */
export function isVerificationHtml(html: string): boolean {
  const lower = html.toLowerCase();
  const cloudflare = [
    'cf-chl',
    'challenge-platform',
    'just a moment',
    'attention required! | cloudflare',
    'checking your browser',
    'cf-browser-verification',
    'cf-turnstile'
  ];
  if (cloudflare.some(marker => lower.includes(marker))) return true;
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
  const headings = [...html.matchAll(/<(?:h1|h2)[^>]*>([\s\S]*?)<\/(?:h1|h2)>/gi)]
    .map(match => (match[1] ?? '').replace(/<[^>]*>/g, ' '))
    .join(' ');
  const focus = `${title} ${headings}`.toLowerCase();
  if (/验证|captcha|verify|just a moment|attention required|cloudflare/i.test(focus)) return true;
  return /请完成.{0,6}验证|人机验证|安全验证|访问受限|verify you are human|checking your browser/i.test(
    lower
  );
}

/** 页面是否像正常 HTML */
function looksLikeHtml(html: string): boolean {
  return /<\/html\s*>/i.test(html) || /<body[\s>]/i.test(html);
}

/** 在结果项附近提取年份与类型 */
function metadataOf(anchor: HtmlNode): Pick<AgeCandidate, 'year' | 'type'> {
  let scope = anchor;
  for (let depth = 0; depth < 5; depth += 1) {
    const parent = scope.parent;
    if (parent === undefined || parent.tag === '#root') break;
    const detailIds = new Set(
      linksOf(parent)
        .map(link => detailIdOf(link.attrs.href ?? ''))
        .filter((id): id is string => id !== null)
    );
    if (detailIds.size > 1) break;
    scope = parent;
  }
  const text = cleanText(scope);
  const yearMatch =
    /首播时间[：:]\s*((?:19|20)\d{2})/.exec(text) ??
    /(?:^|[^\d])((?:19|20)\d{2})(?:[^\d]|$)/.exec(text);
  const year = yearMatch === null ? undefined : Number(yearMatch[1]);
  const typeMatch =
    /动画种类[：:]\s*([^\s]+)/.exec(text) ?? /(剧场版|电影|特别篇|OVA|OAD|TV|WEB|动画)/i.exec(text);
  return {
    ...(year === undefined ? {} : { year }),
    ...(typeMatch === null ? {} : { type: typeMatch[1]!.toUpperCase() })
  };
}

/** 从搜索页提取候选 */
export function parseAgeSearchPage(html: string): AgeSearchParse {
  const root = parseTree(html);
  const anchors: HtmlNode[] = [];
  for (const heading of findAll(root, 'h5')) {
    const link = linksOf(heading).find(item => detailIdOf(item.attrs.href ?? '') !== null);
    if (link !== undefined) anchors.push(link);
  }
  if (anchors.length === 0) {
    for (const link of linksOf(root)) {
      if (detailIdOf(link.attrs.href ?? '') === null) continue;
      const inSearchScope = hasSearchAncestor(link);
      if (inSearchScope) anchors.push(link);
    }
  }
  const items: AgeCandidate[] = [];
  const seen = new Set<string>();
  for (const anchor of anchors) {
    const ageId = detailIdOf(anchor.attrs.href ?? '');
    if (ageId === null || seen.has(ageId)) continue;
    const title = cleanText(anchor);
    if (title === '') continue;
    seen.add(ageId);
    items.push({ ageId, title, ...metadataOf(anchor) });
  }
  if (items.length > 0) return { items, recognized: true };
  const emptyHint = /没有找到|暂无|未找到|无结果|没有相关|结果为空|not found/i.test(html);
  const hasSearchShell = /<section[\s>]/i.test(html) && /搜索|search|query/i.test(html);
  return { items: [], recognized: looksLikeHtml(html) && (emptyHint || hasSearchShell) };
}

/** 链接是否位于带搜索语义的容器里 */
function hasSearchAncestor(link: HtmlNode): boolean {
  let current = link.parent;
  let scoped = false;
  while (current !== undefined && current.tag !== '#root') {
    if (['nav', 'header', 'footer'].includes(current.tag)) return false;
    const className = current.attrs.class ?? '';
    const id = current.attrs.id ?? '';
    if (/search|result|item|card/i.test(`${className} ${id}`)) scoped = true;
    current = current.parent;
  }
  return scoped;
}

/** 从详情页提取标题与第一集播放地址 */
export function parseAgeDetailPage(html: string, ageId: string): AgeDetailParse {
  const root = parseTree(html);
  const headings = findAll(root, 'h2');
  const detailHeading =
    headings.find(node => (node.attrs.class ?? '').includes('video_detail_title')) ?? headings[0];
  let title = detailHeading === undefined ? '' : cleanText(detailHeading);
  if (title === '') {
    const titles = findAll(root, 'title');
    if (titles[0] !== undefined) {
      title = cleanText(titles[0])
        .replace(/\s*[-_|]\s*(AGE|动漫|在线).*$/i, '')
        .trim();
    }
  }
  if (title === '') {
    const h1 = findAll(root, 'h1')[0];
    title = h1 === undefined ? '' : cleanText(h1);
  }
  const groups = new Map<string, { href: string; text: string }[]>();
  for (const link of linksOf(root)) {
    const href = link.attrs.href ?? '';
    const url = ageUrlOf(href);
    if (url === null) continue;
    const matched = PLAY_PATH.exec(url.pathname);
    if (matched?.[1] !== ageId) continue;
    const lineId = matched[2]!;
    const playUrl = playUrlOf(href, ageId);
    if (playUrl === null) continue;
    const entry = { href: playUrl, text: cleanText(link) };
    const bucket = groups.get(lineId);
    if (bucket === undefined) groups.set(lineId, [entry]);
    else bucket.push(entry);
  }
  const valid = [...groups.values()].flat().filter(entry => !isBonus(entry.text));
  let playUrl: string | null = null;
  for (const line of groups.values()) {
    const first = line.find(entry => !isBonus(entry.text) && isEpisodeOne(entry.text));
    if (first !== undefined) {
      playUrl = first.href;
      break;
    }
  }
  if (playUrl === null && valid.length === 1 && !isNonFirstEpisode(valid[0]!.text)) {
    playUrl = valid[0]!.href;
  }
  const hasHeading = findAll(root, 'h1').length > 0 || headings.length > 0;
  const recognized =
    hasHeading || (looksLikeHtml(html) && (groups.size > 0 || /<title/i.test(html)));
  return { title, playUrl, recognized };
}

/** 是否属于预告、特典或第 0 集等非正片内容 */
function isBonus(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return /预告|pv|sp|特典|番外|第0[集话話]|^0$|特别篇/i.test(compact);
}

/** 是否明确标成非第一集 */
function isNonFirstEpisode(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return /第(?:\d+|[二三四五六七八九十百]+)[集话話回]|^(?:ep|e|episode)\d+$|^\d+$/i.test(compact);
}

/** 是否明确为第一集 */
function isEpisodeOne(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  if (compact === '') return false;
  if (/第0*1[集话話回]/.test(compact)) return true;
  if (/第一[集话話回]/.test(compact)) return true;
  return /^(?:ep|e|episode)?0*1(?:[集话話])?$/i.test(compact);
}
