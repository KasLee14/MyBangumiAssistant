/**
 * 根 reducer
 *
 * 职责：组合四个切片，给出根状态与全量动作。
 * 边界：不含切片逻辑，逻辑在各切片里。
 */
import {
  catalogReducer,
  INITIAL_CATALOG_STATE,
  type CatalogAction,
  type CatalogState
} from './catalog';
import { INITIAL_ME_STATE, meReducer, type MeAction, type MeState } from './me';
import { INITIAL_STREAM_STATE, streamReducer, type StreamAction, type StreamState } from './stream';
import { INITIAL_UI_STATE, uiReducer, type UiAction, type UiState } from './ui';

/** 全部 action */
export type AppAction = StreamAction | CatalogAction | UiAction | MeAction;

/** 根状态 */
export interface RootState {
  /** 会话流 */
  stream: StreamState;
  /** 目录 */
  catalog: CatalogState;
  /** 界面 */
  ui: UiState;
  /** 我的 Bangumi */
  me: MeState;
}

/** 初始根状态 */
export const INITIAL_ROOT_STATE: RootState = {
  stream: INITIAL_STREAM_STATE,
  catalog: INITIAL_CATALOG_STATE,
  ui: INITIAL_UI_STATE,
  me: INITIAL_ME_STATE
};

/** 根 reducer */
export function rootReducer(state: RootState = INITIAL_ROOT_STATE, action: AppAction): RootState {
  return {
    stream: streamReducer(state.stream, action),
    catalog: catalogReducer(state.catalog, action),
    ui: uiReducer(state.ui, action),
    me: meReducer(state.me, action)
  };
}
