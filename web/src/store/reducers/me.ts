/**
 * 我的 Bangumi 状态
 *
 * 职责：保存主页开关、在看与想看数据、本地订阅及加载状态。
 * 边界：不发请求，拉取在操作层。
 */
import type { MyCollectionsView, SubscriptionItem } from '../../types/protocol';
import type { AppAction } from './index';

/** 我的 Bangumi 状态 */
export interface MeState {
  /** 是否显示主页 */
  open: boolean;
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
}

/** 初始状态 */
export const INITIAL_ME_STATE: MeState = {
  open: false,
  loading: false,
  view: null,
  error: null,
  subscriptions: null,
  subscriptionsLoading: false,
  subscriptionsError: null
};

/** 我的 Bangumi action */
export type MeAction =
  | { type: 'me/opened' }
  | { type: 'me/closed' }
  | { type: 'me/loading' }
  | { type: 'me/loaded'; view: MyCollectionsView }
  | { type: 'me/failed'; message: string }
  | { type: 'me/subscriptionsLoading' }
  | { type: 'me/subscriptionsLoaded'; items: SubscriptionItem[] }
  | { type: 'me/subscriptionsFailed'; message: string };

/** 我的 Bangumi reducer */
export function meReducer(state: MeState = INITIAL_ME_STATE, action: AppAction): MeState {
  switch (action.type) {
    case 'me/opened':
      return state.open ? state : { ...state, open: true };
    case 'me/closed':
      return state.open ? { ...state, open: false } : state;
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
        subscriptionsError: null
      };
    case 'me/subscriptionsFailed':
      return { ...state, subscriptionsLoading: false, subscriptionsError: action.message };
    default:
      return state;
  }
}
