/**
 * 会话流状态
 *
 * 职责：处理状态帧与增量帧，维护条目与摊平显示。
 * 边界：不生成帧，帧由宿主下发。
 */
import type { ChatScalarsView, MessageBlock, ServerEvent, TranscriptItemView } from '../../types/protocol';
import type { AppAction } from './index';

/** 首帧到达前的占位状态 */
export const INITIAL_SCALARS: ChatScalarsView = {
  ready: false,
  busy: false,
  cancelling: false,
  startedAt: 0,
  status: '正在准备会话',
  modelLabel: '',
  sessionId: '',
  sessionName: '',
  thinking: { current: '', currentLabel: '', available: [], supported: false },
  tokenUsage: null,
  contextUsage: null,
  loginText: '正在检查 Bangumi 登录状态',
  loginState: 'signed-out',
  loginUsername: '',
  proxyLabel: '正在检查网络线路',
  proxyMode: 'auto',
  proxyAddress: '',
  liveContent: [],
  liveThinking: '',
  pending: null,
  loginPrompt: null,
  loginBusy: false,
  loginStatus: '',
};

/** 乐观回显的本地条目 */
export interface PendingEcho {
  /** 回显正文 */
  text: string;
  /** 发出时的会话 id */
  sessionId: string;
}

/** 会话流状态 */
export interface StreamState extends ChatScalarsView {
  /** 宿主实例 id */
  instanceId: string;
  /** 帧版本号 */
  revision: number;
  /** 全部条目 */
  items: TranscriptItemView[];
  /** 事件流是否连通 */
  connected: boolean;
  /** 乐观回显条目 */
  pendingEcho: PendingEcho | null;
  /** 屏幕上的流式正文 */
  displayedContent: MessageBlock[];
  /** 摊平正在追赶的目标 */
  pacedTarget: MessageBlock[];
  /** 应答在途的确认 id */
  answering: string | null;
}

/** 初始会话流状态 */
export const INITIAL_STREAM_STATE: StreamState = {
  ...INITIAL_SCALARS,
  instanceId: '',
  revision: -1,
  items: [],
  connected: false,
  pendingEcho: null,
  displayedContent: [],
  pacedTarget: [],
  answering: null,
};

/** 按 id 合并增量帧条目 */
export function mergeItems(previous: TranscriptItemView[], incoming: TranscriptItemView[]): TranscriptItemView[] {
  const merged = [...previous];
  const positions = new Map(merged.map((item, index) => [item.id, index] as const));
  for (const item of incoming) {
    const at = positions.get(item.id);
    if (at === undefined) { positions.set(item.id, merged.length); merged.push(item); }
    else merged[at] = item;
  }
  return merged;
}

/** 流式状态帧 */
export type StreamFrame = Extract<ServerEvent, { type: 'state' }>;

/** 判断全量帧条目与当前一致 */
function sameItems(previous: readonly TranscriptItemView[], incoming: readonly TranscriptItemView[]): boolean {
  if (previous.length !== incoming.length) return false;
  for (let index = 0; index < previous.length; index += 1) {
    const before = previous[index];
    const after = incoming[index];
    if (before === undefined || after === undefined) return false;
    if (before.id !== after.id || before.version !== after.version) return false;
  }
  return true;
}

/** 流式增量帧 */
export type StreamDeltaFrame = Extract<ServerEvent, { type: 'stream' }>;

/** 会话流 action */
export type StreamAction =
  | { type: 'stream/frame'; frame: StreamFrame }
  | { type: 'stream/delta'; frame: StreamDeltaFrame }
  | { type: 'stream/paced'; content: MessageBlock[] }
  | { type: 'stream/pacedDone' }
  | { type: 'stream/fatal'; message: string }
  | { type: 'stream/connected'; connected: boolean }
  | { type: 'stream/pendingEchoSet'; echo: PendingEcho }
  | { type: 'stream/pendingEchoClear' }
  | { type: 'stream/answerStarted'; id: string }
  | { type: 'stream/answerSettled'; id: string };

/** 会话流 reducer */
export function streamReducer(state: StreamState = INITIAL_STREAM_STATE, action: AppAction): StreamState {
  switch (action.type) {
    case 'stream/frame': {
      const { frame } = action;
      if (frame.instanceId === state.instanceId && frame.revision < state.revision) return state;
      const switched = frame.instanceId !== state.instanceId || frame.state.sessionId !== state.sessionId;
      const replaced = switched || frame.full;
      const items = !replaced ? mergeItems(state.items, frame.items)
        : !switched && sameItems(state.items, frame.items) ? state.items
          : frame.items;
      const echo = state.pendingEcho;
      const settledByHost = echo !== null
        && items.some(item => item.kind === 'user' && item.text === echo.text);
      const otherSession = echo !== null && frame.state.sessionId !== echo.sessionId;
      const pendingEcho = echo === null || settledByHost || otherSession ? null : echo;
      const answering = state.answering !== null
        && (switched || frame.state.pending?.id !== state.answering)
        ? null
        : state.answering;
      const live = frame.state.liveContent;
      const nextRound = frame.items.some(item => item.kind === 'user');
      const tail = !switched && !nextRound
        && live.length === 0 && state.pacedTarget.length > 0 && state.displayedContent.length > 0;
      return {
        ...state, ...frame.state,
        instanceId: frame.instanceId, revision: frame.revision, items, connected: true, pendingEcho, answering,
        pacedTarget: tail ? state.pacedTarget : live,
        displayedContent: tail ? state.displayedContent : live,
      };
    }
    case 'stream/delta': {
      const { frame } = action;
      if (frame.instanceId !== state.instanceId || frame.revision <= state.revision) return state;
      if (frame.delta.scalars.sessionId !== state.sessionId) return state;
      let liveContent = state.liveContent;
      const append = frame.delta.text;
      if (append !== null) {
        const previous = state.liveContent[append.index];
        if (previous !== undefined && previous.type === 'text') {
          const next = [...state.liveContent];
          next[append.index] = { type: 'text', text: previous.text + append.delta };
          liveContent = next;
        }
      }
      return {
        ...state,
        ...frame.delta.scalars,
        liveContent,
        pacedTarget: liveContent,
        liveThinking: state.liveThinking + frame.delta.thinking,
        revision: frame.revision,
        connected: true,
      };
    }
    case 'stream/paced':
      return state.displayedContent === action.content ? state : { ...state, displayedContent: action.content };
    case 'stream/pacedDone':
      return state.displayedContent.length === 0 && state.pacedTarget.length === 0
        ? state
        : { ...state, displayedContent: [], pacedTarget: [] };
    case 'stream/fatal': {
      const items = state.items.map(item => {
        if (item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting')) {
          return { ...item, state: 'unknown' as const };
        }
        if (item.kind === 'reasoning' && item.state === 'running') return { ...item, state: 'done' as const };
        return item;
      });
      return {
        ...state,
        items,
        status: action.message,
        connected: false,
        busy: false,
        cancelling: false,
        answering: null,
      };
    }
    case 'stream/connected':
      return state.connected === action.connected ? state : { ...state, connected: action.connected };
    case 'stream/pendingEchoSet':
      return { ...state, pendingEcho: action.echo };
    case 'stream/pendingEchoClear':
      return state.pendingEcho === null ? state : { ...state, pendingEcho: null };
    case 'stream/answerStarted':
      return state.answering === action.id ? state : { ...state, answering: action.id };
    case 'stream/answerSettled':
      return state.answering === action.id ? { ...state, answering: null } : state;
    default:
      return state;
  }
}
