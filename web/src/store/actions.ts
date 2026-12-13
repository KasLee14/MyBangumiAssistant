/**
 * action creators
 *
 * 职责：给出会话流、目录、界面与主页四组动作的构造器。
 * 边界：不含副作用，副作用在操作层。
 */
import type { ConnectionState } from '../types/api';
import type {
  CommandOptionView,
  DownloadsView,
  EvalRunView,
  MessageBlock,
  ModelOptionView,
  MyCollectionsView,
  ProviderOptionView,
  SessionOptionView,
  SubscriptionItem
} from '../types/protocol';
import type { TranscriptSnapshot } from '../utils/transcriptCache';
import type { CatalogAction } from './reducers/catalog';
import type { MeAction } from './reducers/me';
import type { PendingEcho, StreamAction, StreamDeltaFrame, StreamFrame } from './reducers/stream';
import type {
  NoticeView,
  SendFailureView,
  SettingsPane,
  SwitchFailureView,
  UiAction
} from './reducers/ui';

/** 根 action 联合 */
export type { AppAction } from './reducers';

/** 收到全量状态帧 */
export const frameReceived = (frame: StreamFrame): StreamAction => ({
  type: 'stream/frame',
  frame
});
/** 收到流式增量帧 */
export const deltaReceived = (frame: StreamDeltaFrame): StreamAction => ({
  type: 'stream/delta',
  frame
});
/** 用缓存帧立即铺底 */
export const streamRestored = (snapshot: TranscriptSnapshot): StreamAction => ({
  type: 'stream/restored',
  snapshot
});
/** 推进一格摊平显示 */
export const pacedUpdated = (content: MessageBlock[]): StreamAction => ({
  type: 'stream/paced',
  content
});
/** 摊平播完 */
export const pacedDone = (): StreamAction => ({ type: 'stream/pacedDone' });
/** 流式致命错误 */
export const streamFatal = (message: string): StreamAction => ({
  type: 'stream/fatal',
  message
});
/** 连接状态变化 */
export const connectionChanged = (connection: ConnectionState): StreamAction => ({
  type: 'stream/connection',
  connection
});
/** 设置或清除乐观回显 */
export const pendingEchoSet = (echo: PendingEcho | null): StreamAction => ({
  type: 'stream/pendingEchoSet',
  echo
});
/** 可用模型已加载 */
export const modelsLoaded = (models: ModelOptionView[]): CatalogAction => ({
  type: 'catalog/models',
  models
});
/** 提供方已加载 */
export const providersLoaded = (
  providers: ProviderOptionView[],
  canPersistCredentials: boolean
): CatalogAction => ({
  type: 'catalog/providers',
  providers,
  canPersistCredentials
});
/** 历史会话列表整体替换 */
export const sessionsLoaded = (sessions: SessionOptionView[]): CatalogAction => ({
  type: 'catalog/sessionsLoaded',
  sessions
});
/** 命令候选已加载 */
export const commandsLoaded = (commands: CommandOptionView[]): CatalogAction => ({
  type: 'catalog/commands',
  commands
});
/** 历史会话列表更新 */
export const sessionsUpdated = (sessions: SessionOptionView[]): CatalogAction => ({
  type: 'catalog/sessions',
  sessions
});
/** 切换会话进行中 */
export const switchingSet = (switching: boolean): UiAction => ({
  type: 'ui/switching',
  switching
});
/** 记下正在打开的会话 */
export const sessionPending = (sessionId: string | null): UiAction => ({
  type: 'ui/sessionPending',
  sessionId
});
/** 写会话草稿 */
export const draftSet = (sessionId: string, text: string): UiAction => ({
  type: 'ui/draft',
  sessionId,
  text
});
/** 空草稿时写回原文 */
export const draftRestored = (sessionId: string, text: string): UiAction => ({
  type: 'ui/draftRestore',
  sessionId,
  text
});

/** 设置提示文案与撤销入口 */
export const noticeSet = (text: string | null, action?: NoticeView['action']): UiAction => ({
  type: 'ui/notice',
  notice: text === null ? null : action === undefined ? { text } : { text, action }
});
/** 设置错误文案 */
export const problemSet = (message: string | null): UiAction => ({
  type: 'ui/problem',
  message
});
/** 记下一次未送达的发送 */
export const sendFailureSet = (failure: SendFailureView | null): UiAction => ({
  type: 'ui/sendFailure',
  failure
});
/** 记下一次没有打开的会话 */
export const switchFailureSet = (failure: SwitchFailureView | null): UiAction => ({
  type: 'ui/switchFailure',
  failure
});
/** 重建事件流 */
export const streamReconnect = (): UiAction => ({ type: 'ui/streamReconnect' });
/** 打开设置弹窗 */
export const settingsOpened = (pane: SettingsPane | null): UiAction => ({
  type: 'ui/settingsOpened',
  pane
});
/** 关闭设置弹窗 */
export const settingsClosed = (): UiAction => ({ type: 'ui/settingsClosed' });
/** 打开一条评估用例的详情弹窗 */
export const evalCaseOpened = (caseId: string): UiAction => ({
  type: 'ui/evalCaseOpened',
  caseId
});
/** 关闭评估用例弹窗；执行中的对话不受影响 */
export const evalCaseClosed = (): UiAction => ({ type: 'ui/evalCaseClosed' });
/** 记下一条用例最近一次的执行结果 */
export const evalRunRecorded = (run: EvalRunView): UiAction => ({
  type: 'ui/evalRunRecorded',
  run
});
/** 设置侧栏收起 */
export const collapsedSet = (collapsed: boolean): UiAction => ({
  type: 'ui/collapsedSet',
  collapsed
});
/** 切换侧栏收起 */
export const collapsedToggled = (): UiAction => ({
  type: 'ui/collapsedToggled'
});
/** 置顶或取消置顶 */
export const pinnedToggled = (sessionId: string): UiAction => ({
  type: 'ui/pinnedToggled',
  sessionId
});
/** 归档或取消归档 */
export const archivedToggled = (sessionId: string): UiAction => ({
  type: 'ui/archivedToggled',
  sessionId
});
/** 展开或折叠进程区一条 */
export const processToggled = (key: string, open: boolean): UiAction => ({
  type: 'ui/processToggled',
  key,
  open
});
/** 设置回答后是否推荐追问 */
export const suggestEnabledSet = (enabled: boolean): UiAction => ({
  type: 'ui/suggestEnabledSet',
  enabled
});
/** 切换密钥所属提供方 */
export const credentialProviderSet = (provider: string): UiAction => ({
  type: 'ui/credentialProviderSet',
  provider
});

/** 打开我的 Bangumi 主页 */
export const meOpened = (): MeAction => ({ type: 'me/opened' });
/** 关闭我的 Bangumi 主页 */
export const meClosed = (): MeAction => ({ type: 'me/closed' });
/** 开始拉取在看与想看 */
export const meLoading = (): MeAction => ({ type: 'me/loading' });
/** 拉取完成 */
export const meLoaded = (view: MyCollectionsView): MeAction => ({ type: 'me/loaded', view });
/** 拉取失败 */
export const meFailed = (message: string): MeAction => ({ type: 'me/failed', message });
/** 开始读写订阅 */
export const meSubscriptionsLoading = (): MeAction => ({ type: 'me/subscriptionsLoading' });
/** 订阅读写完成 */
export const meSubscriptionsLoaded = (items: SubscriptionItem[]): MeAction => ({
  type: 'me/subscriptionsLoaded',
  items,
  at: Date.now()
});
/** 订阅读写失败 */
export const meSubscriptionsFailed = (message: string): MeAction => ({
  type: 'me/subscriptionsFailed',
  message
});
/** 开始读取下载数据 */
export const meDownloadsLoading = (): MeAction => ({ type: 'me/downloadsLoading' });
/** 下载数据读取完成 */
export const meDownloadsLoaded = (view: DownloadsView): MeAction => ({
  type: 'me/downloadsLoaded',
  view
});
/** 下载数据读取失败 */
export const meDownloadsFailed = (message: string): MeAction => ({
  type: 'me/downloadsFailed',
  message
});
/** 标记一个动作正在进行 */
export const meBusy = (key: string, busy: boolean): MeAction => ({
  type: 'me/busy',
  key,
  busy
});
