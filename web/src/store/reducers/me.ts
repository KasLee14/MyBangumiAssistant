/**
 * 我的 Bangumi 状态
 *
 * 职责：保存主页开关、在看与想看数据及加载状态。
 * 边界：不发请求，拉取在操作层。
 */
import type { MyCollectionsView } from '../../types/protocol';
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
}

/** 初始状态 */
export const INITIAL_ME_STATE: MeState = {
  open: false,
  loading: false,
  view: null,
  error: null,
};

/** 我的 Bangumi action */
export type MeAction =
  | { type: 'me/opened' }
  | { type: 'me/closed' }
  | { type: 'me/loading' }
  | { type: 'me/loaded'; view: MyCollectionsView }
  | { type: 'me/failed'; message: string };

/** 我的 Bangumi reducer */
export function meReducer(state: MeState = INITIAL_ME_STATE, action: AppAction): MeState {
  switch (action.type) {
    case 'me/opened': return state.open ? state : { ...state, open: true };
    case 'me/closed': return state.open ? { ...state, open: false } : state;
    case 'me/loading': return { ...state, loading: true, error: null };
    case 'me/loaded': return { ...state, loading: false, view: action.view, error: null };
    case 'me/failed': return { ...state, loading: false, error: action.message };
    default: return state;
  }
}
