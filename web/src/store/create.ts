/**
 * store 实例
 *
 * 职责：创建全局状态容器，并把置顶与追问开关订阅落盘。
 * 边界：不含业务动作，动作在操作层。
 */
import { createStore } from "redux";
import { INITIAL_ROOT_STATE, rootReducer } from "./reducers";
import { INITIAL_CATALOG_STATE } from "./reducers/catalog";
import { INITIAL_UI_STATE } from "./reducers/ui";
import { loadPinned, savePinned } from "../utils/pinnedStorage";
import { loadCachedSessions, saveCachedSessions, sessionsSignature } from "../utils/sessionCache";
import { loadSuggestPref, saveSuggestPref } from "../utils/suggestPref";

/** 首屏按窗口宽度定侧栏形态 */
function initialCollapsed(): boolean {
  return typeof window === "undefined" ? false : window.innerWidth <= 1024;
}

/** 全局状态容器 */
export const store = createStore(rootReducer, {
  ...INITIAL_ROOT_STATE,
  catalog: {
    ...INITIAL_CATALOG_STATE,
    sessions: loadCachedSessions(), /* 先展示上次列表，请求回来再校验 */
  },
  ui: {
    ...INITIAL_UI_STATE,
    collapsed: initialCollapsed(),
    pinned: loadPinned(),
    suggestEnabled: loadSuggestPref(),
  },
});

/** 上次落盘的置顶列表 */
let persistedPinned = store.getState().ui.pinned;
/** 上次落盘的追问开关 */
let persistedSuggest = store.getState().ui.suggestEnabled;
/** 上次落盘的会话列表 */
let persistedSessions = store.getState().catalog.sessions;
store.subscribe(() => {
  const { pinned, suggestEnabled } = store.getState().ui;
  if (pinned !== persistedPinned) {
    persistedPinned = pinned;
    savePinned(pinned);
  }
  if (suggestEnabled !== persistedSuggest) {
    persistedSuggest = suggestEnabled;
    saveSuggestPref(suggestEnabled);
  }
  const sessions = store.getState().catalog.sessions;
  if (sessions !== persistedSessions && sessionsSignature(sessions) !== sessionsSignature(persistedSessions)) {
    persistedSessions = sessions;
    saveCachedSessions(sessions);
  }
});

/** store 类型 */
export type AppStore = typeof store;
/** dispatch 类型 */
export type AppDispatch = typeof store.dispatch;

export type { PendingEcho } from "./reducers/stream";
export type { SettingsPane } from "./reducers/ui";
export type { RootState } from "./reducers";
