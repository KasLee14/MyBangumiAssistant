/**
 * 置顶本地持久化
 *
 * 职责：读写浏览器里的置顶会话 id 列表。
 * 边界：不改界面状态，落盘由 store 订阅触发。
 */
import { loadIdList, saveIdList } from './idListStorage';

/** 置顶列表的存储键 */
const STORAGE_KEY = 'bgm-assistant.pinned-sessions';

/** 读回置顶列表，坏数据按空处理 */
export function loadPinned(): string[] {
  return loadIdList(STORAGE_KEY);
}

/** 写回置顶列表，失败不抛 */
export function savePinned(ids: readonly string[]): void {
  saveIdList(STORAGE_KEY, ids);
}
