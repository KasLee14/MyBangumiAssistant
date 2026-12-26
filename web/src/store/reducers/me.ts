/**
 * 我的 Bangumi 状态
 *
 * 职责：保存主页开关、收藏、订阅与下载视图及动作进度。
 * 边界：不发请求，拉取在操作层。
 */
import type { DownloadsView, MyCollectionsView, SubscriptionItem } from '../../types/protocol';
import type { AppAction } from './index';

/** 我的 Bangumi 状态 */
export interface MeState {
  /** 是否显示主页 */
  open: boolean;
  /** 当前显示工具页 */
  tools: boolean;
  /** 是否正在拉取收藏 */
  loading: boolean;
  /** 最近一次拉取结果 */
  view: MyCollectionsView | null;
  /** 拉取失败原因 */
  error: string | null;
  /** 本地订阅；null 表示还没拉过 */
  subscriptions: SubscriptionItem[] | null;
  /** 是否正在读写订阅 */
  subscriptionsLoading: boolean;
  /** 订阅读写失败原因 */
  subscriptionsError: string | null;
  /** 收藏或订阅最近一次读取成功的时间 */
  subscriptionsAt: number | null;
  /** 下载设置、记录与活跃任务 */
  downloads: DownloadsView | null;
  /** 是否正在读取下载数据 */
  downloadsLoading: boolean;
  /** 下载数据读取失败原因 */
  downloadsError: string | null;
  /** 正在进行的动作键；同一键不会并发 */
  busy: Record<string, true>;
}

/** 初始状态 */
export const INITIAL_ME_STATE: MeState = {
  open: false,
  tools: false,
  loading: false,
  view: null,
  error: null,
  subscriptions: null,
  subscriptionsLoading: false,
  subscriptionsError: null,
  subscriptionsAt: null,
  downloads: null,
  downloadsLoading: false,
  downloadsError: null,
  busy: {}
};

/** 我的 Bangumi action */
export type MeAction =
  | { type: 'me/opened' }
  | { type: 'me/tools' }
  | { type: 'me/closed' }
  | { type: 'me/loading' }
  | { type: 'me/loaded'; view: MyCollectionsView }
  | { type: 'me/failed'; message: string }
  | { type: 'me/subscriptionsLoading' }
  | { type: 'me/subscriptionsLoaded'; items: SubscriptionItem[]; at: number }
  | { type: 'me/subscriptionsFailed'; message: string }
  | { type: 'me/downloadsLoading' }
  | { type: 'me/downloadsLoaded'; view: DownloadsView }
  | { type: 'me/downloadsFailed'; message: string }
  | { type: 'me/busy'; key: string; busy: boolean };

/** 我的 Bangumi reducer */
export function meReducer(state: MeState = INITIAL_ME_STATE, action: AppAction): MeState {
  switch (action.type) {
    case 'me/opened':
      return state.open && !state.tools ? state : { ...state, open: true, tools: false };
    case 'me/tools':
      return { ...state, open: true, tools: true };
    case 'me/closed':
      return state.open ? { ...state, open: false, tools: false } : state;
    case 'me/loading':
      return { ...state, loading: true, error: null };
    case 'me/loaded':
      return { ...state, loading: false, view: action.view, error: null };
    case 'me/failed':
      return { ...state, loading: false, error: action.message };
    case 'me/subscriptionsLoading':
      return { ...state, subscriptionsLoading: true, subscriptionsError: null };
    case 'me/subscriptionsLoaded':
      return {
        ...state,
        subscriptionsLoading: false,
        subscriptions: action.items,
        subscriptionsError: null,
        subscriptionsAt: action.at
      };
    case 'me/subscriptionsFailed':
      return { ...state, subscriptionsLoading: false, subscriptionsError: action.message };
    case 'me/downloadsLoading':
      return { ...state, downloadsLoading: true, downloadsError: null };
    case 'me/downloadsLoaded':
      return { ...state, downloadsLoading: false, downloads: action.view, downloadsError: null };
    case 'me/downloadsFailed':
      return { ...state, downloadsLoading: false, downloadsError: action.message };
    case 'me/busy': {
      const present = state.busy[action.key] === true;
      if (present === action.busy) return state;
      if (action.busy) return { ...state, busy: { ...state.busy, [action.key]: true } };
      const busy = { ...state.busy };
      delete busy[action.key];
      return { ...state, busy };
    }
    default:
      return state;
  }
}
