/**
 * 界面状态
 *
 * 职责：保存弹窗、草稿、侧栏、过程展开与提示。
 * 边界：不做持久化，落盘由 store 订阅负责。
 */
import type { AppAction } from './index';

/** 设置行的子弹窗 */
export type SettingsPane = 'credential' | 'model' | 'proxy' | 'login' | 'logout';

/** 界面状态 */
export interface UiState {
  /** 正在切换会话 */
  switching: boolean;
  /** 正在打开的会话 id */
  pendingSessionId: string | null;
  /** 输入草稿，键是会话 id */
  drafts: Record<string, string>;
  /** 设置弹窗是否打开 */
  settingsOpen: boolean;
  /** 用户要去的设置屏 */
  settingsPane: SettingsPane | null;
  /** 屏幕上已渲染的设置屏 */
  lastSettingsPane: SettingsPane | null;
  /** 会话弹窗是否打开 */
  sessionsOpen: boolean;
  /** 侧栏是否收起 */
  collapsed: boolean;
  /** 置顶的会话 id，按置顶顺序 */
  pinned: string[];
  /** 过程区展开计数 */
  reveal: number;
  /** 过程区展开状态，键为轮次或轮次加条目 */
  processOpen: Record<string, boolean>;
  /** 即时提示 */
  notice: string | null;
  /** 错误提示 */
  problem: string | null;
  /** 设置行显示的提供方 */
  credentialProvider: string | null;
}

/** 初始界面状态 */
export const INITIAL_UI_STATE: UiState = {
  switching: false,
  pendingSessionId: null,
  drafts: {},
  settingsOpen: false,
  settingsPane: null,
  lastSettingsPane: null,
  sessionsOpen: false,
  collapsed: false,
  pinned: [],
  reveal: 0,
  processOpen: {},
  notice: null,
  problem: null,
  credentialProvider: null,
};

/** 界面 action */
export type UiAction =
  | { type: 'ui/switching'; switching: boolean }
  | { type: 'ui/sessionPending'; sessionId: string | null }
  | { type: 'ui/draft' | 'ui/draftRestore'; sessionId: string; text: string }
  | { type: 'ui/notice'; message: string | null }
  | { type: 'ui/problem'; message: string | null }
  | { type: 'ui/settingsOpened'; pane: SettingsPane | null }
  | { type: 'ui/settingsClosed' }
  | { type: 'ui/sessionsOpened' }
  | { type: 'ui/sessionsClosed' }
  | { type: 'ui/collapsedSet'; collapsed: boolean }
  | { type: 'ui/collapsedToggled' }
  | { type: 'ui/pinnedToggled'; sessionId: string }
  | { type: 'ui/revealIncremented' }
  | { type: 'ui/processToggled'; key: string; open: boolean }
  | { type: 'ui/credentialProviderSet'; provider: string };

/** 界面 reducer */
export function uiReducer(state: UiState = INITIAL_UI_STATE, action: AppAction): UiState {
  switch (action.type) {
    case 'ui/switching': return { ...state, switching: action.switching };
    case 'ui/sessionPending':
      return state.pendingSessionId === action.sessionId ? state : { ...state, pendingSessionId: action.sessionId };
    case 'ui/draftRestore':
      if (state.drafts[action.sessionId]) return state;
      return { ...state, drafts: { ...state.drafts, [action.sessionId]: action.text } };
    case 'ui/draft': return { ...state, drafts: { ...state.drafts, [action.sessionId]: action.text } };
    case 'ui/notice':
      return { ...state, notice: action.message };
    case 'ui/problem':
      return { ...state, problem: action.message };
    case 'ui/settingsOpened':
      return { ...state, settingsOpen: true, settingsPane: action.pane, lastSettingsPane: action.pane, sessionsOpen: false };
    case 'ui/settingsClosed':
      return { ...state, settingsOpen: false, settingsPane: null };
    case 'ui/sessionsOpened':
      return { ...state, sessionsOpen: true, settingsOpen: false, settingsPane: null, lastSettingsPane: null };
    case 'ui/sessionsClosed':
      return { ...state, sessionsOpen: false };
    case 'ui/collapsedSet':
      return state.collapsed === action.collapsed ? state : { ...state, collapsed: action.collapsed };
    case 'ui/collapsedToggled':
      return { ...state, collapsed: !state.collapsed };
    case 'ui/pinnedToggled': {
      const pinned = state.pinned.includes(action.sessionId)
        ? state.pinned.filter(id => id !== action.sessionId)
        : [action.sessionId, ...state.pinned];
      return { ...state, pinned };
    }
    case 'ui/revealIncremented':
      return { ...state, reveal: state.reveal + 1 };
    case 'ui/processToggled':
      return state.processOpen[action.key] === action.open
        ? state
        : { ...state, processOpen: { ...state.processOpen, [action.key]: action.open } };
    case 'ui/credentialProviderSet':
      return { ...state, credentialProvider: action.provider };
    default:
      return state;
  }
}
