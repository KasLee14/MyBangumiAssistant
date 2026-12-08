/**
 * 追问开关本地持久化
 *
 * 职责：读写浏览器里的「回答后推荐追问」开关。
 * 边界：不改界面状态，落盘由 store 订阅触发。
 */
/** 存储键 */
const STORAGE_KEY = 'bgm-assistant.suggest-followups';

/** 读回开关，缺省为开 */
export function loadSuggestPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** 写回开关，失败不抛 */
export function saveSuggestPref(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* 忽略写入失败 */
  }
}
