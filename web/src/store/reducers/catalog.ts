/**
 * 目录状态
 *
 * 职责：保存模型、会话、提供方与命令并处理更新。
 * 边界：不发请求，拉取在操作层。
 */
import type {
  CatalogView,
  ModelOptionView,
  ProviderOptionView,
  SessionOptionView,
} from '../../types/protocol';
import { mergeCommands } from '../../utils/commands';
import type { CommandHint } from '../../types/commands';
import type { AppAction } from './index';

/** 目录状态 */
export interface CatalogState {
  /** 模型列表 */
  models: ModelOptionView[];
  /** 历史会话列表 */
  sessions: SessionOptionView[];
  /** 提供方列表 */
  providers: ProviderOptionView[];
  /** 是否可持久化密钥 */
  canPersistCredentials: boolean;
  /** 已合并的命令候选 */
  commands: CommandHint[];
}

/** 初始目录状态 */
export const INITIAL_CATALOG_STATE: CatalogState = {
  models: [],
  sessions: [],
  providers: [],
  canPersistCredentials: false,
  commands: mergeCommands([]),
};

/** 目录 action */
export type CatalogAction = { type: 'catalog/loaded'; catalog: CatalogView }
  | { type: 'catalog/sessions'; sessions: SessionOptionView[] };

/** 目录 reducer */
export function catalogReducer(state: CatalogState = INITIAL_CATALOG_STATE, action: AppAction): CatalogState {
  if (action.type === 'catalog/sessions') {
    const sessions = new Map(state.sessions.map(session => [session.id, session]));
    for (const live of action.sessions) sessions.set(live.id, { ...sessions.get(live.id), ...live });
    return { ...state, sessions: [...sessions.values()] };
  }
  if (action.type !== 'catalog/loaded') return state;
  const { models, sessions, providers, canPersistCredentials } = action.catalog;
  return {
    models,
    sessions,
    providers,
    canPersistCredentials,
    commands: mergeCommands(action.catalog.commands),
  };
}
