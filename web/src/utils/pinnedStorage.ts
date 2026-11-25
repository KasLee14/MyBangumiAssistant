/**
 * 置顶本地持久化
 *
 * 职责：读写浏览器里的置顶会话 id 列表。
 * 边界：不改界面状态，落盘由 store 订阅触发。
 */
/** 存储键 */
const STORAGE_KEY = 'bgm-assistant.pinned-sessions';

/** 读回置顶列表，坏数据按空处理 */
export function loadPinned(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

/** 写回置顶列表，失败不抛 */
export function savePinned(ids: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch { /* 忽略写入失败 */ }
}
