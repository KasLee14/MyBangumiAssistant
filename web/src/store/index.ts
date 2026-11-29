/**
 * 全局 store
 *
 * 职责：创建 store，并把置顶变化订阅落盘。
 * 边界：不含业务动作，动作在操作层。
 */
import { createStore } from "redux";
import { INITIAL_ROOT_STATE, rootReducer } from "./reducers";
import { INITIAL_UI_STATE } from "./reducers/ui";
import { loadPinned, savePinned } from "../utils/pinnedStorage";

/** 首屏按窗口宽度定侧栏形态 */
function initialCollapsed(): boolean {
  return typeof window === "undefined" ? false : window.innerWidth <= 1024;
}

/** 全局状态容器 */
export const store = createStore(rootReducer, {
  ...INITIAL_ROOT_STATE,
  ui: {
    ...INITIAL_UI_STATE,
    collapsed: initialCollapsed(),
    pinned: loadPinned(),
  },
});

/** 上次落盘的置顶列表 */
let persistedPinned = store.getState().ui.pinned;
store.subscribe(() => {
  const pinned = store.getState().ui.pinned;
  if (pinned === persistedPinned) return;
  persistedPinned = pinned;
  savePinned(pinned);
});

/** store 类型 */
export type AppStore = typeof store;
/** dispatch 类型 */
export type AppDispatch = typeof store.dispatch;

export type { PendingEcho } from "./reducers/stream";
export type { SettingsPane } from "./reducers/ui";
export type { RootState } from "./reducers";
