/**
 * 归档本地持久化
 *
 * 职责：读写浏览器里的已归档会话 id 列表。
 * 边界：不改界面状态，落盘由 store 订阅触发。
 */
import { loadIdList, saveIdList } from './idListStorage';

/** 归档列表的存储键 */
const STORAGE_KEY = 'bgm-assistant.archived-sessions';

/** 读回归档列表，坏数据按空处理 */
export function loadArchived(): string[] {
  return loadIdList(STORAGE_KEY);
}

/** 写回归档列表，失败不抛 */
export function saveArchived(ids: readonly string[]): void {
  saveIdList(STORAGE_KEY, ids);
}
