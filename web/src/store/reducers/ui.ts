/**
 * 界面状态
 *
 * 职责：保存弹窗、草稿、侧栏、过程展开与提示。
 * 边界：不做持久化，落盘由 store 订阅负责。
 */
import type { EvalRunView, SessionOptionView } from '../../types/protocol';
import type { AppAction } from './index';

/** 设置行的子弹窗 */
export type SettingsPane = 'credential' | 'model' | 'custom' | 'profile' | 'download';

/** 提示条上的撤销动作 */
export interface NoticeActionView {
  /** 按钮文字 */
  label: string;
  /** 撤销的会话操作 */
  kind: 'pin' | 'archive';
  /** 操作前的置顶与归档顺序 */
  before: Pick<UiState, 'pinned' | 'archived'>;
  /** 目标会话 */
  sessionId: string;
}

/** 一条提示 */
export interface NoticeView {
  /** 提示正文 */
  text: string;
  /** 可选的撤销入口 */
  action?: NoticeActionView;
}

/** 一次没有送达的发送 */
export interface SendFailureView {
  /** 发出时的会话 id */
  sessionId: string;
  /** 原输入内容 */
  text: string;
  /** 失败原因 */
  message: string;
}

/** 一次没有打开的会话 */
export interface SwitchFailureView {
  /** 失败原因 */
  message: string;
  /** 要打开的目标；null 表示新会话 */
  session: SessionOptionView | null;
}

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
  /** 正在查看的评估用例；null 表示弹窗关闭 */
  evalCaseId: string | null;
  /** 每条用例最近一次的执行结果，按用例 id */
  evalRuns: Record<string, EvalRunView>;
  /** 用户要去的设置屏 */
  settingsPane: SettingsPane | null;
  /** 屏幕上已渲染的设置屏 */
  lastSettingsPane: SettingsPane | null;
  /** 侧栏是否收起 */
  collapsed: boolean;
  /** 置顶的会话 id，按置顶顺序 */
  pinned: string[];
  /** 已归档的会话 id，按归档顺序 */
  archived: string[];
  /** 过程区展开状态，键为会话与轮次 */
  processOpen: Record<string, boolean>;
  /** 回答后是否推荐追问 */
  suggestEnabled: boolean;
  /** 即时提示 */
  notice: NoticeView | null;
  /** 错误提示 */
  problem: string | null;
  /** 设置行显示的提供方 */
  credentialProvider: string | null;
  /** 未送达的发送；null 表示没有 */
  sendFailure: SendFailureView | null;
  /** 没有打开的会话；null 表示没有 */
  switchFailure: SwitchFailureView | null;
  /** 事件流重建次数 */
  streamEpoch: number;
}

/** 初始界面状态 */
export const INITIAL_UI_STATE: UiState = {
  switching: false,
  pendingSessionId: null,
  drafts: {},
  settingsOpen: false,
  evalCaseId: null,
  evalRuns: {},
  settingsPane: null,
  lastSettingsPane: null,
  collapsed: false,
  pinned: [],
  archived: [],
  processOpen: {},
  suggestEnabled: true,
  notice: null,
  problem: null,
  credentialProvider: null,
  sendFailure: null,
  switchFailure: null,
  streamEpoch: 0
};

/** 界面 action */
export type UiAction =
  | { type: 'ui/switching'; switching: boolean }
  | { type: 'ui/sessionPending'; sessionId: string | null }
  | { type: 'ui/draft' | 'ui/draftRestore'; sessionId: string; text: string }
  | { type: 'ui/notice'; notice: NoticeView | null }
  | { type: 'ui/problem'; message: string | null }
  | { type: 'ui/sendFailure'; failure: SendFailureView | null }
  | { type: 'ui/switchFailure'; failure: SwitchFailureView | null }
  | { type: 'ui/settingsOpened'; pane: SettingsPane | null }
  | { type: 'ui/settingsClosed' }
  | { type: 'ui/evalCaseOpened'; caseId: string }
  | { type: 'ui/evalCaseClosed' }
  | { type: 'ui/evalRunRecorded'; run: EvalRunView }
  | { type: 'ui/collapsedSet'; collapsed: boolean }
  | { type: 'ui/collapsedToggled' }
  | { type: 'ui/sidebarRestored'; before: NoticeActionView['before'] }
  | { type: 'ui/pinnedToggled'; sessionId: string }
  | { type: 'ui/archivedToggled'; sessionId: string }
  | { type: 'ui/processToggled'; key: string; open: boolean }
  | { type: 'ui/suggestEnabledSet'; enabled: boolean }
  | { type: 'ui/credentialProviderSet'; provider: string }
  | { type: 'ui/streamReconnect' };

/** 界面 reducer */
export function uiReducer(state: UiState = INITIAL_UI_STATE, action: AppAction): UiState {
  switch (action.type) {
    case 'ui/switching':
      return { ...state, switching: action.switching };
    case 'ui/sessionPending':
      return state.pendingSessionId === action.sessionId
        ? state
        : { ...state, pendingSessionId: action.sessionId };
    case 'ui/draftRestore':
      if (state.drafts[action.sessionId]) return state;
      return { ...state, drafts: { ...state.drafts, [action.sessionId]: action.text } };
    case 'ui/draft':
      return { ...state, drafts: { ...state.drafts, [action.sessionId]: action.text } };
    case 'ui/notice':
      return { ...state, notice: action.notice };
    case 'ui/problem':
      return { ...state, problem: action.message };
    case 'ui/sendFailure':
      return { ...state, sendFailure: action.failure };
    case 'ui/switchFailure':
      return { ...state, switchFailure: action.failure };
    case 'ui/settingsOpened':
      return {
        ...state,
        settingsOpen: true,
        settingsPane: action.pane,
        lastSettingsPane: action.pane
      };
    case 'ui/settingsClosed':
      return { ...state, settingsOpen: false, settingsPane: null };
    case 'ui/evalCaseOpened':
      return { ...state, evalCaseId: action.caseId };
    case 'ui/evalCaseClosed':
      return state.evalCaseId === null ? state : { ...state, evalCaseId: null };
    case 'ui/evalRunRecorded':
      return { ...state, evalRuns: { ...state.evalRuns, [action.run.caseId]: action.run } };
    case 'ui/collapsedSet':
      return state.collapsed === action.collapsed
        ? state
        : { ...state, collapsed: action.collapsed };
    case 'ui/collapsedToggled':
      return { ...state, collapsed: !state.collapsed };
    case 'ui/sidebarRestored':
      return { ...state, ...action.before, notice: null };
    case 'ui/pinnedToggled': {
      const pinned = state.pinned.includes(action.sessionId)
        ? state.pinned.filter(id => id !== action.sessionId)
        : [action.sessionId, ...state.pinned];
      const archived = pinned.includes(action.sessionId)
        ? state.archived.filter(id => id !== action.sessionId)
        : state.archived;
      return { ...state, pinned, archived };
    }
    case 'ui/archivedToggled': {
      if (state.archived.includes(action.sessionId)) {
        return { ...state, archived: state.archived.filter(id => id !== action.sessionId) };
      }
      return {
        ...state,
        archived: [action.sessionId, ...state.archived],
        pinned: state.pinned.filter(id => id !== action.sessionId)
      };
    }
    case 'ui/processToggled':
      return state.processOpen[action.key] === action.open
        ? state
        : { ...state, processOpen: { ...state.processOpen, [action.key]: action.open } };
    case 'ui/suggestEnabledSet':
      return state.suggestEnabled === action.enabled
        ? state
        : { ...state, suggestEnabled: action.enabled };
    case 'ui/credentialProviderSet':
      return { ...state, credentialProvider: action.provider };
    case 'ui/streamReconnect':
      return { ...state, streamEpoch: state.streamEpoch + 1 };
    default:
      return state;
  }
}
