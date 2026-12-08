/**
 * 蜜柑搜索页解析
 *
 * 职责：从搜索结果页抽出番剧卡片与资源行。
 * 边界：只认页面结构，不含网络；改版即解析为空。
 */
import type { MikanBangumi, MikanRelease, MikanSearchResult } from './types.js';

/** 一次最多解析的资源行数 */
const MAX_ROWS = 120;

/** 蜜柑站点根地址 */
const MIKAN_ORIGIN = 'https://mikanani.me';

/** 相对地址补全为绝对地址 */
function absolute(href: string): string {
  if (href === '') return '';
  if (/^https?:\/\//i.test(href)) return href;
  return `${MIKAN_ORIGIN}${href.startsWith('/') ? '' : '/'}${href}`;
}

/** 常见命名实体 */
const ENTITY: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
};

/** 解码数字与命名实体 */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITY[body.toLowerCase()] ?? whole;
  });
}

/** 去标签、解码并压平空白 */
function textOf(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** 取属性值；取不到返回空串 */
function attrOf(attributes: string, name: string): string {
  const matched = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(attributes);
  return matched?.[1]?.trim() ?? '';
}

/** 标题开头的字幕组名；没有返回空串 */
function subgroupOf(title: string): string {
  const matched = /^[【[]([^】\]]+)[】\]]/.exec(title);
  return matched?.[1]?.trim() ?? '';
}

/** 资源行的稳定标识：优先用集数页地址里的哈希 */
function releaseId(episodeUrl: string, torrentUrl: string, index: number): string {
  const matched =
    /\/([a-fA-F0-9]{16,64})(?:[./]|$)/.exec(episodeUrl) ??
    /\/([a-fA-F0-9]{16,64})(?:[./]|$)/.exec(torrentUrl);
  return matched?.[1]?.toLowerCase() ?? `r${index}`;
}

/** 解析番剧卡片区：ul.an-ul 内的 li */
function parseBangumis(html: string): MikanBangumi[] {
  const region = /<ul[^>]*class="[^"]*\ban-ul\b[^"]*"[^>]*>([\s\S]*?)<\/ul>/i.exec(html);
  const body = region?.[1] ?? '';
  if (body === '') return [];
  const bangumis: MikanBangumi[] = [];
  const seen = new Set<string>();
  for (const item of body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
    const block = item[1];
    if (block === undefined) continue;
    const link = /<a([^>]*href="\/Home\/Bangumi\/(\d+)"[^>]*)>([\s\S]*?)<\/a>/i.exec(block);
    if (link === null) continue;
    const id = link[2];
    if (id === undefined || seen.has(id)) continue;
    seen.add(id);
    const body = link[3] ?? '';
    const titleNode = /<[^>]*class="[^"]*an-text[^"]*"[^>]*>([\s\S]*?)<\/[a-zA-Z]+>/i.exec(block);
    const title = textOf(titleNode?.[1] ?? '') || textOf(body);
    const cover =
      attrOf(link[1] ?? '', 'data-src') || /data-src="([^"]+)"/i.exec(block)?.[1]?.trim() || '';
    bangumis.push({
      id,
      title,
      coverUrl: absolute(cover),
      hasUpdate: block.includes('num-node')
    });
  }
  return bangumis;
}

/** 解析一条资源行；结构不全返回 null */
function parseRow(block: string, index: number): MikanRelease | null {
  const link = /<a([^>]*magnet-link-wrap[^>]*)>([\s\S]*?)<\/a>/i.exec(block);
  if (link === null) return null;
  const title = textOf(link[2] ?? '');
  if (title === '') return null;
  const episodeUrl = attrOf(link[1] ?? '', 'href');
  const torrentHref = /href="(\/Download\/[^"]+)"/i.exec(block)?.[1]?.trim() ?? '';
  const cells = [...block.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(cell =>
    textOf(cell[1] ?? '')
  );
  return {
    id: releaseId(episodeUrl, torrentHref, index),
    title,
    subgroup: subgroupOf(title),
    size: cells[2] ?? '',
    pubDate: cells[3] ?? '',
    torrentUrl: absolute(torrentHref),
    episodeUrl: absolute(episodeUrl)
  };
}

/** 解析搜索页 HTML */
export function parseSearchHtml(html: string, query: string): MikanSearchResult {
  const releases: MikanRelease[] = [];
  const rows = /<tr[^>]*class="[^"]*js-search-results-row[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi;
  let matched = rows.exec(html);
  while (matched !== null && releases.length < MAX_ROWS) {
    const block = matched[1];
    if (block !== undefined) {
      const release = parseRow(block, releases.length);
      if (release !== null) releases.push(release);
    }
    matched = rows.exec(html);
  }
  return { query, bangumis: parseBangumis(html), releases };
}
