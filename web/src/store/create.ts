/**
 * store 实例
 *
 * 职责：创建全局状态容器，并把置顶、归档与追问开关订阅落盘。
 * 边界：不含业务动作，动作在操作层。
 */
import { createStore } from 'redux';

import { loadArchived, saveArchived } from '../utils/archiveStorage';
import {
  loadCachedCollections,
  loadCachedSubscriptions,
  saveCachedCollections,
  saveCachedSubscriptions
} from '../utils/meCache';
import { loadPinned, savePinned } from '../utils/pinnedStorage';
import { loadCachedSessions, saveCachedSessions, sessionsSignature } from '../utils/sessionCache';
import { loadSuggestPref, saveSuggestPref } from '../utils/suggestPref';
import { writeTranscript, type TranscriptSnapshot } from '../utils/transcriptCache';
import { INITIAL_ROOT_STATE, rootReducer } from './reducers';
import { INITIAL_CATALOG_STATE } from './reducers/catalog';
import { INITIAL_ME_STATE } from './reducers/me';
import { INITIAL_UI_STATE } from './reducers/ui';

/** 首屏按窗口宽度定侧栏形态 */
function initialCollapsed(): boolean {
  return typeof window === 'undefined' ? false : window.innerWidth <= 1024;
}

/** 全局状态容器 */
export const store = createStore(rootReducer, {
  ...INITIAL_ROOT_STATE,
  catalog: {
    ...INITIAL_CATALOG_STATE,
    sessions: loadCachedSessions() /* 先展示上次列表，请求回来再校验 */
  },
  ui: {
    ...INITIAL_UI_STATE,
    collapsed: initialCollapsed(),
    pinned: loadPinned(),
    archived: loadArchived(),
    suggestEnabled: loadSuggestPref()
  },
  me: {
    ...INITIAL_ME_STATE,
    view: loadCachedCollections() /* 先展示上次结果，进主页不再等请求 */,
    subscriptions: loadCachedSubscriptions()
  }
});

/** 上次落盘的置顶列表 */
let persistedPinned = store.getState().ui.pinned;
/** 上次落盘的归档列表 */
let persistedArchived = store.getState().ui.archived;
/** 上次落盘的追问开关 */
let persistedSuggest = store.getState().ui.suggestEnabled;
/** 上次落盘的会话列表 */
let persistedSessions = store.getState().catalog.sessions;
/** 上次落盘的本人收藏 */
let persistedMeView = store.getState().me.view;
/** 上次落盘的订阅列表 */
let persistedSubscriptions = store.getState().me.subscriptions;
/** 上次写进正文缓存的流状态 */
let persistedStream = store.getState().stream;
/** 把当前会话的最近一帧写进内存缓存 */
function cacheStream(): void {
  const stream = store.getState().stream;
  const previous = persistedStream;
  if (stream === previous) return;
  const changed =
    stream.instanceId !== previous.instanceId ||
    stream.revision !== previous.revision ||
    stream.pacedTarget !== previous.pacedTarget ||
    stream.sessionId !== previous.sessionId ||
    stream.items !== previous.items ||
    stream.liveContent !== previous.liveContent ||
    stream.liveThinking !== previous.liveThinking ||
    stream.busy !== previous.busy ||
    stream.cancelling !== previous.cancelling ||
    stream.startedAt !== previous.startedAt ||
    stream.status !== previous.status ||
    stream.tokenUsage !== previous.tokenUsage ||
    stream.contextUsage !== previous.contextUsage ||
    stream.ready !== previous.ready ||
    stream.thinking !== previous.thinking;
  if (!changed) return;
  persistedStream = stream;
  if (stream.sessionId === '') return;
  const snapshot: TranscriptSnapshot = {
    instanceId: stream.instanceId,
    revision: stream.revision,
    items: stream.items,
    displayedContent: stream.displayedContent,
    pacedTarget: stream.pacedTarget,
    scalars: {
      ready: stream.ready,
      busy: stream.busy,
      cancelling: stream.cancelling,
      startedAt: stream.startedAt,
      status: stream.status,
      modelLabel: stream.modelLabel,
      sessionId: stream.sessionId,
      sessionName: stream.sessionName,
      thinking: stream.thinking,
      tokenUsage: stream.tokenUsage,
      contextUsage: stream.contextUsage,
      liveContent: stream.liveContent,
      liveThinking: stream.liveThinking
    }
  };
  writeTranscript(snapshot);
}
store.subscribe(() => {
  cacheStream();
  const { pinned, archived, suggestEnabled } = store.getState().ui;
  if (pinned !== persistedPinned) {
    persistedPinned = pinned;
    savePinned(pinned);
  }
  if (archived !== persistedArchived) {
    persistedArchived = archived;
    saveArchived(archived);
  }
  if (suggestEnabled !== persistedSuggest) {
    persistedSuggest = suggestEnabled;
    saveSuggestPref(suggestEnabled);
  }
  const sessions = store.getState().catalog.sessions;
  if (
    sessions !== persistedSessions &&
    sessionsSignature(sessions) !== sessionsSignature(persistedSessions)
  ) {
    persistedSessions = sessions;
    saveCachedSessions(sessions);
  }
  const { view, subscriptions } = store.getState().me;
  if (view !== persistedMeView) {
    persistedMeView = view;
    if (view !== null) saveCachedCollections(view);
  }
  if (subscriptions !== persistedSubscriptions) {
    persistedSubscriptions = subscriptions;
    if (subscriptions !== null) saveCachedSubscriptions(subscriptions);
  }
});

/** store 类型 */
export type AppStore = typeof store;
/** dispatch 类型 */
export type AppDispatch = typeof store.dispatch;

export type { PendingEcho } from './reducers/stream';
export type {
  NoticeActionView,
  NoticeView,
  SendFailureView,
  SettingsPane,
  SwitchFailureView
} from './reducers/ui';
export type { RootState } from './reducers';
