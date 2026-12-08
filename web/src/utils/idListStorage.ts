/**
 * id 列表本地存储
 *
 * 职责：按键读写浏览器里的字符串 id 列表。
 * 边界：不校验 id 含义，坏数据一律按空处理。
 */

/** 从指定键读回 id 列表 */
export function loadIdList(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

/** 把 id 列表写回指定键 */
export function saveIdList(key: string, ids: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* 忽略写入失败 */
  }
}
