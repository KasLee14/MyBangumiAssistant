/**
 * 数据域原语：JSON 归一、截断、清洗、分页元信息与类型标签
 *
 * 职责：与具体实体无关的纯函数，被实体投影与工具实现共用。
 * 边界：不发 HTTP、不决定返回哪些字段；实体投影在 entities.ts。
 */
export type JsonRecord = Record<string, unknown>;

export const SUBJECT_TYPE_LABELS: Record<number, string> = {
  1: '书籍',
  2: '动画',
  3: '音乐',
  4: '游戏',
  6: '三次元',
};

export const EPISODE_TYPE_LABELS: Record<number, string> = {
  0: '正片',
  1: 'SP',
  2: 'OP',
  3: 'ED',
  4: '预告/宣传/广告',
  5: 'MAD',
  6: '其他',
};

export const COLLECTION_TYPE_LABELS: Record<number, string> = {
  1: '想看/想读/想听/想玩',
  2: '看过/读过/听过/玩过',
  3: '在看/在读/在听/在玩',
  4: '搁置',
  5: '抛弃',
};

export const PERSON_TYPE_LABELS: Record<number, string> = {
  1: '个人',
  2: '公司',
  3: '组合',
};

export const CHARACTER_TYPE_LABELS: Record<number, string> = {
  1: '角色',
  2: '机体',
  3: '舰船',
  4: '组织',
};

export function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function truncateText(
  value: unknown,
  maxChars: number,
): { text: string | null; truncated?: boolean; totalChars?: number } {
  if (typeof value !== 'string') return { text: null };
  const trimmed = value.replace(/\r\n?/g, '\n').trim();
  if (!trimmed) return { text: null };
  const chars = Array.from(trimmed);
  if (chars.length <= maxChars) {
    return { text: trimmed };
  }
  return {
    text: `${chars.slice(0, maxChars).join('')}…`,
    truncated: true,
    totalChars: chars.length,
  };
}

export function cleanBbcode(value: string): string {
  const normalized = value.replace(/\r\n?/g, '\n');
  return normalized
    .split(/(\[code(?:=[^\]]*)?\][\s\S]*?\[\/code\])/gi)
    .map((part) => {
      if (/^\[code(?:=[^\]]*)?\]/i.test(part)) {
        return part.replace(/^\[code(?:=[^\]]*)?\]/i, '代码：\n').replace(/\[\/code\]$/i, '\n');
      }
      return part
        .replace(/\[url=([^\]\r\n]+)\]([\s\S]*?)\[\/url\]/gi, '$2 ($1)')
        .replace(/\[url\]([\s\S]*?)\[\/url\]/gi, '$1')
        .replace(/\[img(?:=[^\]]*)?\]([\s\S]*?)\[\/img\]/gi, '[图片: $1]')
        .replace(/\[quote(?:=([^\]]*))?\]/gi, (_m, by: string | undefined) => `\n引用${by ? `(${by})` : ''}:\n`)
        .replace(/\[\/quote\]/gi, '\n')
        .replace(/\[\/?list(?:=[^\]]*)?\]/gi, '\n')
        .replace(/\[\*\]/g, '\n- ')
        .replace(/\[\/?(?:b|i|u|s|size|color|font|align|center|left|right|mask|collapse)(?:=[^\]]*)?\]/gi, '');
    })
    .join('')
    .trim();
}

export function unixSecondsToIso(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return new Date(value * 1000).toISOString();
  }
  return null;
}

export function normalizeInfobox(
  raw: unknown,
  maxItems = 40,
  maxValueChars = 300,
): { items: Array<{ key: string; value: string | Array<{ k?: string; v: string }> }>; truncated?: boolean } {
  const list = asArray(raw);
  const items: Array<{ key: string; value: string | Array<{ k?: string; v: string }> }> = [];

  for (const entry of list.slice(0, maxItems)) {
    const row = asRecord(entry);
    const key = asString(row.key);
    if (!key) continue;

    if (typeof row.value === 'string') {
      const cut = truncateText(row.value, maxValueChars);
      if (cut.text !== null) items.push({ key, value: cut.text });
    } else if (Array.isArray(row.value)) {
      const pairs: Array<{ k?: string; v: string }> = [];
      for (const sub of row.value.slice(0, 30)) {
        const pair = asRecord(sub);
        const v = truncateText(pair.v, maxValueChars).text;
        if (v === null) continue;
        const k = asString(pair.k);
        pairs.push(k ? { k, v } : { v });
      }
      if (pairs.length > 0) items.push({ key, value: pairs });
    }
  }

  return list.length > maxItems ? { items, truncated: true } : { items };
}

export interface PageMeta {
  total: number | null;
  limit: number;
  offset: number;
  returnedCount: number;
  nextOffset: number | null;
  hasMore: boolean;
  complete: boolean;
  totalKind?: 'exact' | 'estimated' | 'unknown';
}

export function buildPageMeta(input: {
  total: number | null;
  limit: number;
  offset: number;
  returnedCount: number;
  totalKind?: 'exact' | 'estimated' | 'unknown';
}): PageMeta {
  const { total, limit, offset, returnedCount, totalKind } = input;
  const hasMore =
    total !== null
      ? offset + returnedCount < total && returnedCount > 0
      : returnedCount >= limit && returnedCount > 0;
  const nextOffset = hasMore ? offset + returnedCount : null;
  const complete = total !== null ? offset === 0 && returnedCount >= total : !hasMore && offset === 0;

  return {
    total,
    limit,
    offset,
    returnedCount,
    nextOffset,
    hasMore,
    complete,
    ...(totalKind ? { totalKind } : {}),
  };
}
