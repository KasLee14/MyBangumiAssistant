/**
 * 全局选择器
 *
 * 职责：从根状态取出界面需要的各项数据。
 * 边界：不做渲染，也不改状态。
 */
import type { RootState } from './reducers';
import type { TranscriptItemView } from '../types/protocol';

/** 会话流切片 */
export const selectStream = (state: RootState) => state.stream;
/** 全部条目 */
export const selectItems = (state: RootState) => state.stream.items;
/** 屏幕上的流式正文 */
export const selectDisplayedContent = (state: RootState) => state.stream.displayedContent;
/** 是否处于收尾播放 */
export const selectPacedTail = (state: RootState): boolean =>
  state.stream.liveContent.length === 0 && state.stream.displayedContent.length > 0;
/** 流式思考正文 */
export const selectLiveThinking = (state: RootState) => state.stream.liveThinking;
/** 是否有轮次在途 */
export const selectBusy = (state: RootState) => state.stream.busy;
/** 待确认的写入 */
export const selectPending = (state: RootState) => state.stream.pending;
/** 乐观回显条目 */
export const selectPendingEcho = (state: RootState) => state.stream.pendingEcho;
/** 模型列表 */
export const selectModels = (state: RootState) => state.catalog.models;
/** 历史会话列表 */
export const selectSessions = (state: RootState) => state.catalog.sessions;
/** 提供方列表 */
export const selectProviders = (state: RootState) => state.catalog.providers;
/** 命令候选 */
export const selectCommands = (state: RootState) => state.catalog.commands;
/** 是否可持久化密钥 */
export const selectCanPersistCredentials = (state: RootState) => state.catalog.canPersistCredentials;
/** 设置弹窗是否打开 */
export const selectSettingsOpen = (state: RootState) => state.ui.settingsOpen;
/** 正在查看的评估用例；弹窗关闭时为 null */
export const selectEvalCaseId = (state: RootState): string | null => state.ui.evalCaseId;
/** 每条用例最近一次的执行结果，按用例 id */
export const selectEvalRuns = (state: RootState) => state.ui.evalRuns;
/** 用户要去的设置屏 */
export const selectSettingsPane = (state: RootState) => state.ui.settingsPane;
/** 屏幕上已渲染的设置屏 */
export const selectLastSettingsPane = (state: RootState) => state.ui.lastSettingsPane;
/** 侧栏是否收起 */
export const selectCollapsed = (state: RootState) => state.ui.collapsed;
/** 回答后是否推荐追问 */
export const selectSuggestEnabled = (state: RootState) => state.ui.suggestEnabled;
/** 即时提示 */
export const selectNotice = (state: RootState) => state.ui.notice;
/** 错误提示 */
export const selectProblem = (state: RootState) => state.ui.problem;
/** 是否显示首屏引导 */
export const selectHeroPhase = (state: RootState): boolean =>
  state.stream.items.length === 0
  && !state.stream.busy
  && state.stream.liveContent.length === 0
  && !state.stream.liveThinking
  && state.stream.pendingEcho === null;
/** 设置行显示的提供方 */
export const selectCredentialProvider = (state: RootState): string =>
  state.ui.credentialProvider
  ?? state.catalog.providers.find(provider => provider.current)?.id
  ?? state.catalog.providers[0]?.id
  ?? '';

/** 最近一轮的轮次条目；还没有轮次时为 null */
export const selectLastTurn = (state: RootState): Extract<TranscriptItemView, { kind: 'turn' }> | null => {
  for (let index = state.stream.items.length - 1; index >= 0; index -= 1) {
    const item = state.stream.items[index];
    if (item !== undefined && item.kind === 'turn') return item;
  }
  return null;
};

/** 当前会话最后一轮的轮号；没有轮次时为 0，评估执行拿它记起点 */
export const selectLastTurnNumber = (state: RootState): number => selectLastTurn(state)?.turn ?? 0;
