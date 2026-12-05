/**
 * 会话列表本地缓存
 *
 * 职责：读写侧栏会话列表的稳定字段，并提供差异签名。
 * 边界：不改 store；灌入与回写由 create.ts 的初始化与订阅触发。
 */
import type { SessionOptionView } from '../types/protocol';

/** 存储键 */
const STORAGE_KEY = 'bgm-assistant.sessions.v1';
/** 结构版本；字段或语义变化时递增，旧缓存自动作废 */
const VERSION = 1;
/** 缓存有效期 */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** 最多缓存条数 */
const MAX_ROWS = 300;

/** 落盘结构 */
interface CachedSessions {
  /** 结构版本 */
  version: number;
  /** 写入时间戳 */
  savedAt: number;
  /** 会话列表 */
  sessions: SessionOptionView[];
}

/** 只保留稳定字段 */
function stable(session: SessionOptionView): SessionOptionView | null {
  if (typeof session.id !== 'string' || session.id === '') return null;
  return {
    id: session.id,
    path: session.path,
    name: session.name,
    modified: session.modified,
    messageCount: session.messageCount,
    current: false,
  };
}

/** 读回缓存；版本、时效、结构不符都按空处理 */
export function loadCachedSessions(): SessionOptionView[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return [];
    const cache = parsed as Partial<CachedSessions>;
    if (cache.version !== VERSION || typeof cache.savedAt !== 'number') return [];
    if (Date.now() - cache.savedAt > MAX_AGE_MS) return [];
    if (!Array.isArray(cache.sessions)) return [];
    const rows: SessionOptionView[] = [];
    for (const item of cache.sessions.slice(0, MAX_ROWS)) {
      if (typeof item !== 'object' || item === null) continue;
      const row = stable(item as SessionOptionView);
      if (row !== null) rows.push(row);
    }
    return rows;
  } catch {
    return [];
  }
}

/** 写回缓存，失败不抛 */
export function saveCachedSessions(sessions: readonly SessionOptionView[]): void {
  if (typeof window === 'undefined') return;
  try {
    const rows = sessions
      .map(stable)
      .filter((row): row is SessionOptionView => row !== null)
      .slice(0, MAX_ROWS);
    const cache: CachedSessions = { version: VERSION, savedAt: Date.now(), sessions: rows };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch { /* 忽略写入失败 */ }
}

/** 列表签名：id + 修改时间 + 消息数，用于差异比较 */
export function sessionsSignature(sessions: readonly SessionOptionView[]): string {
  return sessions
    .map(session => `${session.id}|${session.modified}|${session.messageCount}`)
    .sort()
    .join('\n');
}
