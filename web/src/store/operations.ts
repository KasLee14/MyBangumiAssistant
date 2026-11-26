/**
 * 界面动作集合
 *
 * 职责：把请求、提示与状态写入收敛成一组动作。
 * 边界：不渲染界面，只改 store 与发请求。
 */
import type {
  LoginInputPayload,
  ProxyPayload,
  SessionOptionView,
  ThinkingLevelName,
} from '../types/protocol';
import {
  answerConfirmation,
  cancelLogin,
  cancelRound,
  clearCredential as clearCredentialRequest,
  fetchCatalog,
  logout,
  selectModel as selectModelRequest,
  selectSession,
  selectThinkingLevel as selectThinkingLevelRequest,
  startLogin,
  submitCredential,
  submitInput,
  submitLoginInput,
  submitProxy,
  rememberSession,
} from '../utils/api';
import { helpText } from '../utils/commands';
import type { CommandHint } from '../types/commands';
import {
  answerStarted,
  answerSettled,
  catalogLoaded,
  collapsedToggled,
  credentialProviderSet,
  noticeSet,
  pendingEchoSet,
  pinnedToggled,
  problemSet,
  revealIncremented,
  sessionsClosed,
  sessionsOpened,
  settingsClosed,
  settingsOpened,
  frameReceived,
  sessionPending,
  switchingSet,
} from './actions';
import type { AppStore } from './index';
import type { SettingsPane } from './reducers/ui';

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 每个 store 在飞的目录请求 */
const catalogLoads = new WeakMap<AppStore, Promise<void>>();
/** 每个 store 的会话切换请求序号 */
const selectionRequests = new WeakMap<AppStore, number>();
/** 每个 store 是否正在新建会话 */
const creatingSessions = new WeakMap<AppStore, boolean>();

/** 界面可发起的全部动作 */
export interface Actions {
  /** 重取目录 */
  loadCatalog(): Promise<void>;
  /** 提交输入 */
  send(input: string): Promise<void>;
  /** 提交并乐观回显 */
  optimisticSend(input: string): Promise<void>;
  /** 新建会话 */
  newSession(): Promise<void>;
  /** 恢复历史会话 */
  resumeSession(session: SessionOptionView): Promise<void>;
  /** 选中并切换会话 */
  pickSession(session: SessionOptionView): void;
  /** 打开设置弹窗 */
  openSettings(pane: SettingsPane | null): Promise<void>;
  /** 打开会话弹窗 */
  openSessions(): Promise<void>;
  /** 打开密钥子屏 */
  openCredentialPane(provider: string): void;
  /** 切换设置子屏 */
  switchPane(pane: SettingsPane): void;
  /** 回到设置主屏 */
  closePane(): void;
  /** 关闭设置弹窗 */
  closeSettings(): void;
  /** 关闭会话弹窗 */
  closeSessions(): void;
  /** 切换侧栏收起 */
  toggleSidebar(): void;
  /** 置顶或取消置顶 */
  togglePinned(sessionId: string): void;
  /** 执行本地命令 */
  localCommand(command: CommandHint): void;
  /** 接受确认 */
  confirm(id: string): void;
  /** 拒绝确认 */
  reject(id: string): void;
  /** 停止当前轮 */
  stopRound(): void;
  /** 提交密钥 */
  applyCredential(provider: string, key: string, persist: boolean): Promise<void>;
  /** 清除密钥 */
  clearCredential(provider: string): Promise<void>;
  /** 切换模型 */
  pickModel(provider: string, model: string): Promise<void>;
  /** 切换思考强度 */
  pickThinkingLevel(level: ThinkingLevelName, label: string): Promise<void>;
  /** 切换网络线路 */
  applyProxy(mode: ProxyPayload['mode'], url?: string): Promise<void>;
  /** 提交登录输入 */
  answerLoginInput(payload: LoginInputPayload, done: string): Promise<void>;
  /** 发起 Bangumi 登录 */
  startBangumiLogin(email: string, password: string): Promise<void>;
  /** 中止 Bangumi 登录 */
  cancelBangumiLogin(): void;
  /** 退出 Bangumi 登录 */
  bangumiLogout(): Promise<void>;
  /** 显示提示 */
  notice(text: string): void;
  /** 关闭提示 */
  dismissNotice(): void;
  /** 关闭错误提示 */
  dismissProblem(): void;
}

/** 按 store 创建动作集合 */
export function createActions(store: AppStore): Actions {
  const dispatch = store.dispatch;
  const state = () => store.getState();

  const notifyFailure = (error: unknown): never => {
    dispatch(noticeSet(message(error)));
    throw error;
  };
  const notifyOnly = (error: unknown): void => { dispatch(noticeSet(message(error))); };

  const loadCatalog = (): Promise<void> => {
    const inFlight = catalogLoads.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = fetchCatalog()
      .then(catalog => { dispatch(catalogLoaded(catalog)); })
      .finally(() => { catalogLoads.delete(store); });
    catalogLoads.set(store, pending);
    return pending;
  };

  const send = (input: string): Promise<void> => {
    if (state().ui.switching || !state().stream.ready) return Promise.reject(new Error('会话正在切换，请稍后发送。'));
    const value = input.trim();
    if (!value) return Promise.resolve();
    if (value.startsWith('/') && !value.includes('\n')) {
      const name = value.split(/\s/, 1)[0]!;
      if (state().catalog.commands.some(command => command.value === name) === false) {
        dispatch(problemSet('没有匹配命令，请继续编辑；输入 / 查看命令列表。'));
        return Promise.resolve();
      }
    }
    dispatch(problemSet(null));
    return submitInput(value).catch(notifyFailure);
  };

  const optimisticSend = (input: string): Promise<void> => {
    const text = input.trim();
    if (!text) return Promise.resolve();
    const started = send(input);
    if (text.startsWith('/') && !text.includes('\n')) return started;
    dispatch(pendingEchoSet({ text, sessionId: state().stream.sessionId }));
    return started;
  };

  /** 判断是否已经在看这个会话 */
  const viewing = (session: SessionOptionView): boolean =>
    session.id === state().stream.sessionId && !state().ui.switching;
  /** 判断这一次选择是否仍是最新的一次 */
  const latest = (request: number): boolean => selectionRequests.get(store) === request;

  const switchSession = async (session?: SessionOptionView): Promise<void> => {
    if (session !== undefined && viewing(session)) return;
    const request = (selectionRequests.get(store) ?? 0) + 1;
    selectionRequests.set(store, request);
    dispatch(sessionPending(session?.id ?? null));
    dispatch(switchingSet(true));
    dispatch(settingsClosed());
    try {
      const frame = await selectSession(session);
      if (!latest(request)) return;
      dispatch(frameReceived(frame));
      rememberSession(state().stream.sessionId);
    } catch (error) { notifyFailure(error); }
    finally {
      if (latest(request)) {
        dispatch(switchingSet(false));
        dispatch(sessionPending(null));
      }
    }
  };
  const newSession = (): Promise<void> => {
    if (creatingSessions.get(store) === true) return Promise.resolve();
    creatingSessions.set(store, true);
    return switchSession().finally(() => { creatingSessions.set(store, false); });
  };
  const resumeSession = (session: SessionOptionView): Promise<void> => switchSession(session);

  const openSettings = async (pane: SettingsPane | null): Promise<void> => {
    try { await loadCatalog(); } catch { /* 打开前重取失败就用缓存 */ }
    dispatch(settingsOpened(pane));
  };

  const openSessions = async (): Promise<void> => {
    try { await loadCatalog(); } catch { /* 同上 */ }
    dispatch(sessionsOpened());
  };

  const localCommand = (command: CommandHint): void => {
    switch (command.action) {
      case 'help': dispatch(noticeSet(helpText(state().catalog.commands))); return;
      case 'details': dispatch(revealIncremented()); return;
      case 'exit': dispatch(noticeSet('Web 终端不需要 /exit；直接关闭标签页即可，宿主仍在运行。')); return;
      case 'new': void newSession().catch(() => { /* 失败已提示 */ }); return;
      case 'model': void openSettings('model'); return;
      case 'sessions': void openSessions(); return;
      default: return;
    }
  };

  const answer = (id: string, accepted: boolean): void => {
    dispatch(answerStarted(id));
    void answerConfirmation(id, accepted)
      .catch(notifyOnly)
      .finally(() => { dispatch(answerSettled(id)); });
  };

  return {
    loadCatalog,
    send,
    optimisticSend,
    newSession,
    resumeSession,
    pickSession: session => {
      dispatch(sessionsClosed());
      void resumeSession(session).catch(() => { /* 失败已提示 */ });
    },

    openSettings,
    openSessions,
    openCredentialPane: provider => {
      dispatch(credentialProviderSet(provider));
      dispatch(settingsOpened('credential'));
    },
    switchPane: pane => { dispatch(settingsOpened(pane)); },
    closePane: () => { dispatch(settingsOpened(null)); },
    closeSettings: () => { dispatch(settingsClosed()); },
    closeSessions: () => { dispatch(sessionsClosed()); },
    toggleSidebar: () => { dispatch(collapsedToggled()); },
    togglePinned: sessionId => { dispatch(pinnedToggled(sessionId)); },

    localCommand,
    confirm: id => { answer(id, true); },
    reject: id => { answer(id, false); },
    stopRound: () => { void cancelRound().catch(notifyOnly); },

    applyCredential: async (provider, key, persist) => {
      await submitCredential(provider, key, persist);
      dispatch(noticeSet(persist
        ? `已为 ${provider} 保存密钥到本机，重启后仍然生效。`
        : `已为 ${provider} 填入密钥；密钥只用于本次运行。`));
      dispatch(credentialProviderSet(provider));
    },
    clearCredential: async provider => {
      await clearCredentialRequest(provider);
      dispatch(noticeSet(`已清除 ${provider} 保存在本机的密钥。`));
      dispatch(credentialProviderSet(provider));
    },
    pickModel: async (provider, model) => {
      await selectModelRequest(provider, model);
      dispatch(noticeSet(`已切换到 ${provider}/${model}。`));
    },
    pickThinkingLevel: async (level, label) => {
      try {
        await selectThinkingLevelRequest(level);
        dispatch(noticeSet(`思考强度已切换为 ${label}（${level}），并已保存为本机默认。`));
      } catch (error) {
        dispatch(noticeSet(message(error)));
      }
    },
    applyProxy: async (mode, url) => {
      await submitProxy(mode, url);
      dispatch(noticeSet('网络线路已切换，仅本次运行生效。'));
    },
    answerLoginInput: async (payload, done) => {
      await submitLoginInput(payload);
      dispatch(noticeSet(done));
    },
    startBangumiLogin: async (email, password) => {
      await startLogin(email, password);
      dispatch(noticeSet('Bangumi 登录成功。'));
    },
    cancelBangumiLogin: () => { void cancelLogin().catch(() => { /* 已结束的登录不必再取消 */ }); },
    bangumiLogout: async () => {
      await logout();
      dispatch(noticeSet('已退出 Bangumi 登录。'));
    },

    notice: text => { dispatch(noticeSet(text)); },
    dismissNotice: () => { dispatch(noticeSet(null)); },
    dismissProblem: () => { dispatch(problemSet(null)); },
  };
}
