/**
 * 会话流状态
 *
 * 职责：处理状态帧与增量帧，维护条目与摊平显示。
 * 边界：不生成帧，帧由宿主下发。
 */
import type { ConnectionState } from '../../types/api';
import type {
  ChatScalarsView,
  MessageBlock,
  ServerEvent,
  TranscriptItemView
} from '../../types/protocol';
import type { TranscriptSnapshot } from '../../utils/transcriptCache';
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
  liveContent: [],
  liveThinking: ''
};

/** 乐观回显的本地条目 */
export interface PendingEcho {
  /** 回显正文 */
  text: string;
  /** 发出时的会话 id */
  sessionId: string;
  /** 本次发送序号；没有起点时为 null */
  sendId: number | null;
}

/** 宿主确认回显时对应的正式条目 */
export interface SettledEcho {
  /** 本次发送序号 */
  sendId: number;
  /** 正式用户条目的 id */
  itemId: number;
}

/** 会话流状态 */
export interface StreamState extends ChatScalarsView {
  /** 宿主实例 id */
  instanceId: string;
  /** 帧版本号 */
  revision: number;
  /** 全部条目 */
  items: TranscriptItemView[];
  /** 事件流连接阶段 */
  connection: ConnectionState;
  /** 乐观回显条目 */
  pendingEcho: PendingEcho | null;
  /** 回显落到正式条目的对应关系 */
  settledEcho: SettledEcho | null;
  /** 屏幕上的流式正文 */
  displayedContent: MessageBlock[];
  /** 摊平正在追赶的目标 */
  pacedTarget: MessageBlock[];
  /** 事件流中断说明；null 表示没有 */
  failure: string | null;
}

/** 初始会话流状态 */
export const INITIAL_STREAM_STATE: StreamState = {
  ...INITIAL_SCALARS,
  instanceId: '',
  revision: -1,
  items: [],
  connection: 'connecting',
  pendingEcho: null,
  settledEcho: null,
  displayedContent: [],
  pacedTarget: [],
  failure: null
};

/** 按 id 合并增量帧条目 */
export function mergeItems(
  previous: TranscriptItemView[],
  incoming: TranscriptItemView[]
): TranscriptItemView[] {
  const merged = [...previous];
  const positions = new Map(merged.map((item, index) => [item.id, index] as const));
  for (const item of incoming) {
    const at = positions.get(item.id);
    if (at === undefined) {
      positions.set(item.id, merged.length);
      merged.push(item);
    } else merged[at] = item;
  }
  return merged;
}

/** 流式状态帧 */
export type StreamFrame = Extract<ServerEvent, { type: 'state' }>;

/** 判断全量帧条目与当前一致 */
function sameItems(
  previous: readonly TranscriptItemView[],
  incoming: readonly TranscriptItemView[]
): boolean {
  if (previous.length !== incoming.length) return false;
  for (let index = 0; index < previous.length; index += 1) {
    const before = previous[index];
    const after = incoming[index];
    if (before === undefined || after === undefined) return false;
    if (before.id !== after.id || before.version !== after.version) return false;
  }
  return true;
}

/** 判断已显示正文是否仍是目标的逐字前缀 */
function stillPrefix(displayed: readonly MessageBlock[], target: readonly MessageBlock[]): boolean {
  if (displayed.length === 0) return true;
  if (displayed.length > target.length) return false;
  for (let index = 0; index < displayed.length - 1; index += 1) {
    if (displayed[index] !== target[index]) return false;
  }
  const shown = displayed[displayed.length - 1];
  const real = target[displayed.length - 1];
  if (shown === undefined || real === undefined) return false;
  if (shown === real) return true;
  if (shown.type !== 'text' || real.type !== 'text') return false;
  return real.text.startsWith(shown.text);
}

/** 一次切换后的显示基线：有缓存就先用缓存 */
function paintBaseline(
  snapshot: TranscriptSnapshot | null
): Pick<StreamState, 'displayedContent' | 'pacedTarget'> {
  if (snapshot === null) return { displayedContent: [], pacedTarget: [] };
  const live = snapshot.scalars.liveContent;
  const shown = snapshot.displayedContent.length > 0 ? snapshot.displayedContent : live;
  return { displayedContent: shown, pacedTarget: live.length > 0 ? live : snapshot.pacedTarget };
}

/** 流式增量帧 */
export type StreamDeltaFrame = Extract<ServerEvent, { type: 'stream' }>;

/** 会话流 action */
export type StreamAction =
  | { type: 'stream/frame'; frame: StreamFrame }
  | { type: 'stream/delta'; frame: StreamDeltaFrame }
  | { type: 'stream/restored'; snapshot: TranscriptSnapshot }
  | { type: 'stream/paced'; content: MessageBlock[] }
  | { type: 'stream/pacedDone' }
  | { type: 'stream/fatal'; message: string }
  | { type: 'stream/connection'; connection: ConnectionState }
  | { type: 'stream/pendingEchoSet'; echo: PendingEcho | null };

/** 会话流 reducer */
export function streamReducer(
  state: StreamState = INITIAL_STREAM_STATE,
  action: AppAction
): StreamState {
  switch (action.type) {
    case 'stream/frame': {
      const { frame } = action;
      if (frame.instanceId === state.instanceId && frame.revision < state.revision) return state;
      const switched =
        frame.instanceId !== state.instanceId || frame.state.sessionId !== state.sessionId;
      const replaced = switched || frame.full;
      const items = !replaced
        ? mergeItems(state.items, frame.items)
        : !switched && sameItems(state.items, frame.items)
          ? state.items
          : frame.items;
      const echo = state.pendingEcho;
      const added = switched ? [] : items.slice(state.items.length);
      const settledItem = added.find(item => item.kind === 'user' && item.text === echo?.text);
      const settledByHost = echo !== null && settledItem !== undefined;
      const questionIndex = added.map(item => item.kind).lastIndexOf('user');
      const newQuestion = questionIndex >= 0;
      const answer = added
        .slice(questionIndex + 1)
        .reverse()
        .find(item => item.kind === 'assistant');
      const finalContent = answer?.kind === 'assistant' ? answer.content : undefined;
      const otherSession = echo !== null && frame.state.sessionId !== echo.sessionId;
      const pendingEcho = echo === null || settledByHost || otherSession ? null : echo;
      const settledEcho: SettledEcho | null =
        settledItem !== undefined && echo !== null && echo.sendId !== null
          ? { sendId: echo.sendId, itemId: settledItem.id }
          : switched
            ? null
            : state.settledEcho;
      const live = frame.state.liveContent;
      const tail =
        !switched &&
        !newQuestion &&
        live.length === 0 &&
        state.displayedContent.length > 0 &&
        state.pacedTarget.length > 0;
      const kept =
        !switched && live.length > 0 && (newQuestion || stillPrefix(state.displayedContent, live));
      /** 一次性到达的整段回答：也走逐字输出 */
      const burstText =
        !switched &&
        !frame.full &&
        !tail &&
        !kept &&
        live.length === 0 &&
        state.displayedContent.length === 0
          ? finalContent?.length === 1 && finalContent[0]?.type === 'text'
            ? finalContent[0].text
            : undefined
          : undefined;
      const displayedContent: MessageBlock[] = switched
        ? live
        : tail
          ? state.displayedContent
          : kept
            ? newQuestion
              ? []
              : state.displayedContent
            : burstText !== undefined
              ? [{ type: 'text', text: '' }]
              : live;
      const pacedTarget: MessageBlock[] = switched
        ? live
        : tail
          ? (finalContent ?? state.pacedTarget)
          : burstText !== undefined
            ? [{ type: 'text', text: burstText }]
            : live;
      return {
        ...state,
        ...frame.state,
        instanceId: frame.instanceId,
        revision: frame.revision,
        items,
        connection: 'online',
        pendingEcho,
        settledEcho,
        pacedTarget,
        displayedContent,
        failure: null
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
        if (previous?.type === 'text') {
          const next = [...state.liveContent];
          next[append.index] = { type: 'text', text: previous.text + append.delta };
          liveContent = next;
        }
      }
      return {
        ...state,
        ...frame.delta.scalars,
        liveContent,
        pacedTarget: liveContent.length > 0 ? liveContent : state.pacedTarget,
        liveThinking: state.liveThinking + frame.delta.thinking,
        revision: frame.revision,
        connection: 'online',
        failure: null
      };
    }
    case 'stream/restored': {
      const { snapshot } = action;
      return {
        ...state,
        ...snapshot.scalars,
        instanceId: snapshot.instanceId,
        revision: snapshot.revision,
        items: snapshot.items,
        pendingEcho: null,
        settledEcho: null,
        ...paintBaseline(snapshot)
      };
    }
    case 'stream/paced':
      return state.displayedContent === action.content
        ? state
        : { ...state, displayedContent: action.content };
    case 'stream/pacedDone':
      return state.displayedContent.length === 0 && state.pacedTarget.length === 0
        ? state
        : { ...state, displayedContent: [], pacedTarget: [] };
    case 'stream/fatal': {
      const items = state.items.map(item => {
        if (item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting')) {
          return { ...item, state: 'unknown' as const };
        }
        if (item.kind === 'reasoning' && item.state === 'running')
          return { ...item, state: 'done' as const };
        return item;
      });
      return {
        ...state,
        items,
        status: action.message,
        connection: 'offline',
        busy: false,
        cancelling: false,
        failure: action.message
      };
    }
    case 'stream/connection':
      return state.connection === action.connection
        ? state
        : { ...state, connection: action.connection };
    case 'stream/pendingEchoSet':
      return action.echo !== null && state.liveContent.length === 0
        ? {
            ...state,
            pendingEcho: action.echo,
            settledEcho: null,
            displayedContent: [],
            pacedTarget: []
          }
        : { ...state, pendingEcho: action.echo, settledEcho: null };
    default:
      return state;
  }
}
