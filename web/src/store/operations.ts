/**
 * 界面动作集合
 *
 * 职责：把请求、提示与状态写入收敛成一组动作。
 * 边界：不渲染界面，只改 store 与发请求。
 */
import type {
  AgeResolveRequest,
  AgeResolveResult,
  CatalogRefreshView,
  CustomProviderPayload,
  CustomProviderView,
  DownloadAddView,
  DownloadConnectionView,
  DownloadRecordStatus,
  DownloadRemoveView,
  DownloadRevealView,
  DownloadSettingsPayload,
  DownloadSettingsView,
  DownloadTaskView,
  ProfileView,
  ProviderDetailView,
  ResourceListView,
  ServerEvent,
  SessionOptionView,
  SubscriptionCheckView,
  SubscriptionDownloadRule,
  SubscriptionItem,
  SubscriptionOptionsView,
  SubscriptionPayload,
  SubscriptionPreviewView,
  SubscriptionRefreshView,
  ThinkingLevelName
} from '../types/protocol';
import {
  addCustomProvider as addCustomProviderRequest,
  addDownload as addDownloadRequest,
  addSubscription as addSubscriptionRequest,
  cancelRound,
  checkDownloadStatus as checkDownloadStatusRequest,
  checkSubscription as checkSubscriptionRequest,
  clearCredential as clearCredentialRequest,
  createSession,
  fetchCommands,
  fetchDownloads,
  fetchModels,
  fetchMyCollections,
  fetchProfile,
  fetchProviders,
  fetchResources as fetchResourcesRequest,
  fetchSessions,
  fetchSubscriptionOptions,
  fetchSubscriptions,
  pauseDownload as pauseDownloadRequest,
  previewSubscription as previewSubscriptionRequest,
  providerDetail as providerDetailRequest,
  refreshCatalog as refreshCatalogRequest,
  refreshSubscriptions as refreshSubscriptionsRequest,
  rememberSession,
  removeCustomProvider as removeCustomProviderRequest,
  removeDownload as removeDownloadRequest,
  removeSubscription as removeSubscriptionRequest,
  resolveAge as resolveAgeRequest,
  resumeDownload as resumeDownloadRequest,
  resumeSession as resumeSessionRequest,
  retryDownload as retryDownloadRequest,
  revealDownload as revealDownloadRequest,
  saveDownloadSettings as saveDownloadSettingsRequest,
  saveProfile as saveProfileRequest,
  selectModel as selectModelRequest,
  selectThinkingLevel as selectThinkingLevelRequest,
  submitCredential,
  submitInput,
  testDownloadConnection as testDownloadConnectionRequest,
  updateSubscriptionDownload as updateSubscriptionDownloadRequest
} from '../utils/api';
import { clearMeCache } from '../utils/meCache';
import { dropSendOrigin, peekSendOrigin } from '../utils/sendOrigin';
import { sessionsSignature } from '../utils/sessionCache';
import { readTranscript, type TranscriptSnapshot } from '../utils/transcriptCache';
import {
  archivedToggled,
  collapsedToggled,
  commandsLoaded,
  connectionChanged,
  credentialProviderSet,
  frameReceived,
  meBusy,
  meClosed,
  meDownloadsFailed,
  meDownloadsLoaded,
  meDownloadsLoading,
  meFailed,
  meLoaded,
  meLoading,
  meOpened,
  meSubscriptionsFailed,
  meSubscriptionsLoaded,
  meSubscriptionsLoading,
  modelsLoaded,
  noticeSet,
  pendingEchoSet,
  pinnedToggled,
  problemSet,
  providersLoaded,
  sendFailureSet,
  sessionPending,
  sessionsLoaded,
  settingsClosed,
  settingsOpened,
  streamReconnect,
  streamRestored,
  suggestEnabledSet,
  switchFailureSet,
  switchingSet
} from './actions';
import type { AppStore } from './create';
import type { SendFailureView, SettingsPane, SwitchFailureView } from './reducers/ui';

/** 会话状态帧 */
type StateFrame = Extract<ServerEvent, { type: 'state' }>;

/** 取错误的文案 */
const message = (error: unknown): string => (error instanceof Error ? error.message : '请求失败。');

/** 每个 store 在飞的模型请求 */
const modelLoads = new WeakMap<AppStore, Promise<void>>();
/** 每个 store 在飞的提供方请求 */
const providerLoads = new WeakMap<AppStore, Promise<void>>();
/** 每个 store 在飞的会话列表请求 */
const sessionLoads = new WeakMap<AppStore, Promise<void>>();
/** 每个 store 在飞的命令请求 */
const commandLoads = new WeakMap<AppStore, Promise<void>>();
/** 每个 store 在飞的目录刷新 */
const catalogRefreshes = new WeakMap<AppStore, Promise<CatalogRefreshView>>();

/** 把目录刷新结果写成提示，无变化不打扰 */
const catalogRefreshNotice = (result: CatalogRefreshView): string | null => {
  if (result.timedOut) return '检查模型目录超时，列表可能仍是旧的。';
  const failed = result.failed.length === 0 ? '' : `；${result.failed.length} 个提供方未能更新`;
  if (result.added === 0 && result.removed === 0) {
    return failed === '' ? null : `模型目录未更新${failed}。`;
  }
  return `已更新模型目录：新增 ${result.added} 个、移除 ${result.removed} 个模型${failed}。`;
};

/** 下载动作的忙碌时长下限，避免加载态一闪而过 */
const MIN_DOWNLOAD_BUSY_MS = 400;

/** 等 qBittorrent 落地任务状态的上限 */
const TASK_SETTLE_MS = 4_000;

/** 跑一个下载动作并补足忙碌时长下限 */
const withMinBusy = async <T>(work: Promise<T>): Promise<T> => {
  const startedAt = Date.now();
  try {
    return await work;
  } finally {
    const left = MIN_DOWNLOAD_BUSY_MS - (Date.now() - startedAt);
    if (left > 0) await new Promise(resolve => setTimeout(resolve, left));
  }
};

/** 每个 store 的会话切换请求序号 */
const selectionRequests = new WeakMap<AppStore, number>();
/** 每个 store 是否正在新建会话 */
const creatingSessions = new WeakMap<AppStore, boolean>();

/** 界面可发起的全部动作 */
export interface Actions {
  /** 加载可用模型 */
  loadModels(): Promise<void>;
  /** 加载提供方与凭据状态 */
  loadProviders(): Promise<void>;
  /** 加载历史会话列表 */
  loadSessions(): Promise<void>;
  /** 加载斜杠命令候选 */
  loadCommands(): Promise<void>;
  /** 让宿主刷新模型目录，并重取目录 */
  refreshCatalog(): Promise<CatalogRefreshView>;
  /** 添加自定义提供方，并重取目录 */
  addCustomProvider(payload: CustomProviderPayload): Promise<CustomProviderView>;
  /** 读取提供方详情，用于配置回填 */
  providerDetail(provider: string): Promise<ProviderDetailView>;
  /** 读取本机保存的本人 Bangumi 账号 */
  loadProfile(): Promise<ProfileView>;
  /** 保存本人 Bangumi 账号 */
  saveProfile(username: string): Promise<ProfileView>;
  /** 清除本人 Bangumi 账号 */
  clearProfile(): Promise<ProfileView>;
  /** 打开我的 Bangumi 主页 */
  openMe(): void;
  /** 关闭我的 Bangumi 主页 */
  closeMe(): void;
  /** 拉取在看与想看 */
  loadMyCollections(): Promise<void>;
  /** 读取本地订阅 */
  loadSubscriptions(): Promise<void>;
  /** 新增订阅 */
  addSubscription(payload: SubscriptionPayload): Promise<SubscriptionItem>;
  /** 删除订阅 */
  removeSubscription(bgmId: number): Promise<void>;
  /** 手动刷新订阅 */
  refreshSubscriptions(): Promise<SubscriptionRefreshView>;
  /** 读取下载设置、记录与进度 */
  loadDownloads(silent?: boolean): Promise<void>;
  /** 用已保存的设置检查下载器连接 */
  checkDownloadConnection(): Promise<DownloadConnectionView>;
  /** 保存下载设置 */
  saveDownloadSettings(payload: DownloadSettingsPayload): Promise<DownloadSettingsView>;
  /** 测试下载连接 */
  testDownloadConnection(payload: DownloadSettingsPayload): Promise<DownloadConnectionView>;
  /** 手动推送一条资源到 qBittorrent */
  downloadRelease(
    bgmId: number,
    releaseId: string,
    meta?: { title?: string; image?: string | null }
  ): Promise<DownloadAddView>;
  /** 暂停一条任务 */
  pauseDownload(releaseId: string): Promise<DownloadTaskView>;
  /** 继续一条任务 */
  resumeDownload(releaseId: string): Promise<DownloadTaskView>;
  /** 重试一条失败任务 */
  retryDownload(releaseId: string): Promise<DownloadAddView>;
  /** 在文件管理器里定位保存目录 */
  revealDownload(releaseId: string): Promise<DownloadRevealView>;
  /** 移出一条任务 */
  removeDownload(releaseId: string, deleteFiles: boolean): Promise<DownloadRemoveView>;
  /** 修改订阅的自动下载规则 */
  updateSubscriptionDownload(
    bgmId: number,
    rule: SubscriptionDownloadRule | null
  ): Promise<SubscriptionCheckView>;
  /** 立即检查一条订阅 */
  checkSubscriptionNow(bgmId: number): Promise<SubscriptionCheckView>;
  /** 读取添加订阅弹窗的可选项 */
  loadSubscriptionOptions(bgmId: number): Promise<SubscriptionOptionsView>;
  /** 读取一部番剧当前可获取的资源 */
  loadResources(bgmId: number): Promise<ResourceListView>;
  /** 解析 AGE 在线播放目标 */
  resolveAge(request: AgeResolveRequest, signal?: AbortSignal): Promise<AgeResolveResult>;
  /** 预览规则命中的资源 */
  previewSubscription(
    bgmId: number,
    rule: SubscriptionDownloadRule
  ): Promise<SubscriptionPreviewView>;
  /** 记住当前选中的提供方 */
  selectCredentialProvider(provider: string): void;
  /** 删除一个自定义提供方，并重取目录 */
  removeCustomProvider(provider: string): Promise<void>;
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
  /** 打开密钥子屏 */
  openCredentialPane(provider: string): void;
  /** 切换设置子屏 */
  switchPane(pane: SettingsPane): void;
  /** 回到设置主屏 */
  closePane(): void;
  /** 关闭设置弹窗 */
  closeSettings(): void;
  /** 切换侧栏收起 */
  toggleSidebar(): void;
  /** 切换回答后是否推荐追问 */
  toggleSuggest(): void;
  /** 置顶或取消置顶 */
  togglePinned(sessionId: string): void;
  /** 归档或取消归档 */
  toggleArchived(sessionId: string): void;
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
  /** 显示提示 */
  notice(text: string): void;
  /** 关闭提示 */
  dismissNotice(): void;
  /** 关闭错误提示 */
  dismissProblem(): void;
  /** 撤销上一条可撤销提示 */
  undoNotice(): void;
  /** 关闭未送达提示 */
  dismissSendFailure(): void;
  /** 关闭会话加载失败提示 */
  dismissSwitchFailure(): void;
  /** 重建事件流连接 */
  reconnect(): void;
}

/** 按 store 创建动作集合 */
export function createActions(store: AppStore): Actions {
  const dispatch = store.dispatch;
  const state = () => store.getState();

  const notifyOnly = (error: unknown): void => {
    dispatch(noticeSet(message(error)));
  };

  /** 把网络层报错翻成用户能读懂的一句话 */
  const humanize = (error: unknown): string => {
    const raw = message(error);
    return /failed to fetch|networkerror|load failed|network request failed/i.test(raw)
      ? '网络连接失败，请检查网络后重试。'
      : raw;
  };

  /** 把当前流状态整理成可回放的快照 */
  const snapshotNow = (): TranscriptSnapshot => {
    const stream = state().stream;
    return {
      instanceId: stream.instanceId,
      revision: stream.revision,
      items: stream.items,
      displayedContent: stream.displayedContent,
      pacedTarget: stream.pacedTarget,
      scalars: {
        ready: stream.ready,
        busy: stream.busy,
        cancelling: stream.cancelling,
        startedAt: stream.startedAt,
        status: stream.status,
        modelLabel: stream.modelLabel,
        sessionId: stream.sessionId,
        sessionName: stream.sessionName,
        thinking: stream.thinking,
        tokenUsage: stream.tokenUsage,
        contextUsage: stream.contextUsage,
        liveContent: stream.liveContent,
        liveThinking: stream.liveThinking
      }
    };
  };

  const loadModels = (): Promise<void> => {
    const inFlight = modelLoads.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = fetchModels()
      .then(view => {
        dispatch(modelsLoaded(view.models));
      })
      .finally(() => {
        modelLoads.delete(store);
      });
    modelLoads.set(store, pending);
    return pending;
  };

  const loadProviders = (): Promise<void> => {
    const inFlight = providerLoads.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = fetchProviders()
      .then(view => {
        dispatch(providersLoaded(view.providers, view.canPersistCredentials));
      })
      .finally(() => {
        providerLoads.delete(store);
      });
    providerLoads.set(store, pending);
    return pending;
  };

  const loadSessions = (): Promise<void> => {
    const inFlight = sessionLoads.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = fetchSessions()
      .then(view => {
        /* 与首屏缓存或上一次结果一致时不重渲染整列。 */
        if (sessionsSignature(view.sessions) !== sessionsSignature(state().catalog.sessions)) {
          dispatch(sessionsLoaded(view.sessions));
        }
      })
      .finally(() => {
        sessionLoads.delete(store);
      });
    sessionLoads.set(store, pending);
    return pending;
  };

  const loadCommands = (): Promise<void> => {
    const inFlight = commandLoads.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = fetchCommands()
      .then(view => {
        dispatch(commandsLoaded(view.commands));
      })
      .finally(() => {
        commandLoads.delete(store);
      });
    commandLoads.set(store, pending);
    return pending;
  };

  /** 设置类操作只关心模型与提供方，两个请求并行 */
  const loadSettings = (): Promise<void> =>
    Promise.all([loadModels(), loadProviders()]).then(() => undefined);

  const refreshCatalog = (): Promise<CatalogRefreshView> => {
    const inFlight = catalogRefreshes.get(store);
    if (inFlight !== undefined) return inFlight;
    const pending = (async () => {
      const result = await refreshCatalogRequest();
      await loadSettings().catch(() => {
        /* 失败时保留旧列表 */
      });
      const text = catalogRefreshNotice(result);
      if (text !== null) dispatch(noticeSet(text));
      return result;
    })().finally(() => {
      catalogRefreshes.delete(store);
    });
    catalogRefreshes.set(store, pending);
    return pending;
  };

  const send = (input: string): Promise<void> => {
    if (state().ui.switching || !state().stream.ready)
      return Promise.reject(new Error('会话正在切换，请稍后发送。'));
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
    return submitInput(value, state().ui.suggestEnabled);
  };

  const optimisticSend = (input: string): Promise<void> => {
    const text = input.trim();
    if (!text) return Promise.resolve();
    const sessionId = state().stream.sessionId;
    const origin = peekSendOrigin(sessionId, text);
    dispatch(sendFailureSet(null));
    const started = send(input);
    if (text.startsWith('/') && !text.includes('\n')) return started;
    dispatch(pendingEchoSet({ text, sessionId, sendId: origin?.id ?? null }));
    return started.catch((error: unknown) => {
      dispatch(pendingEchoSet(null));
      if (origin !== null) dropSendOrigin(origin.id);
      const failure: SendFailureView = {
        sessionId,
        text,
        message: `${humanize(error)}原文已保留，可重新发送。`
      };
      dispatch(sendFailureSet(failure));
      throw error;
    });
  };

  /** 判断是否已经在看这个会话 */
  const viewing = (session: SessionOptionView): boolean =>
    session.id === state().stream.sessionId && !state().ui.switching;
  /** 判断这一次选择是否仍是最新的一次 */
  const latest = (request: number): boolean => selectionRequests.get(store) === request;

  let confirmed: TranscriptSnapshot | null = null;
  const enterSession = async (
    pendingId: string | null,
    request: () => Promise<StateFrame>,
    target: SessionOptionView | null
  ): Promise<void> => {
    const seq = (selectionRequests.get(store) ?? 0) + 1;
    selectionRequests.set(store, seq);
    confirmed ??= snapshotNow();
    const before = confirmed;
    const cached = target === null ? null : readTranscript(target.id);
    dispatch(sessionPending(pendingId));
    dispatch(switchingSet(true));
    dispatch(settingsClosed());
    dispatch(sendFailureSet(null));
    dispatch(switchFailureSet(null));
    if (cached !== null) dispatch(streamRestored(cached));
    try {
      const frame = await request();
      if (!latest(seq)) return;
      dispatch(frameReceived(frame));
      rememberSession(state().stream.sessionId);
    } catch (error) {
      if (!latest(seq)) return;
      if (state().stream.sessionId !== before.scalars.sessionId) dispatch(streamRestored(before));
      const failure: SwitchFailureView = { message: humanize(error), session: target };
      dispatch(switchFailureSet(failure));
    } finally {
      if (latest(seq)) {
        confirmed = null;
        dispatch(switchingSet(false));
        dispatch(sessionPending(null));
      }
    }
  };
  /** 新建会话；当前已是空草稿时不重复创建 */
  const newSession = (): Promise<void> => {
    if (creatingSessions.get(store) === true) return Promise.resolve();
    const current = state().catalog.sessions.find(
      session => session.id === state().stream.sessionId
    );
    if (!state().ui.switching && current?.blank === true) return Promise.resolve();
    creatingSessions.set(store, true);
    return enterSession(null, createSession, null).finally(() => {
      creatingSessions.set(store, false);
    });
  };
  const resumeSession = (session: SessionOptionView): Promise<void> => {
    if (viewing(session)) return Promise.resolve();
    return enterSession(session.id, () => resumeSessionRequest(session), session);
  };

  /** 置顶提示里的会话名 */
  const nameOf = (sessionId: string): string => {
    const name = state().catalog.sessions.find(session => session.id === sessionId)?.name ?? '';
    return name.length > 16 ? `${name.slice(0, 16)}…` : name;
  };

  const openSettings = async (pane: SettingsPane | null): Promise<void> => {
    if (pane === 'profile') {
      dispatch(settingsOpened(pane));
      return;
    }
    if (pane === 'download') {
      dispatch(settingsOpened(pane));
      await loadDownloads();
      return;
    }
    try {
      await loadSettings();
    } catch {
      /* 打开前重取失败就用缓存 */
    }
    dispatch(settingsOpened(pane));
  };

  /** 在飞的主页收藏请求 */
  let meLoad: Promise<void> | null = null;

  /** 拉取本机账号的在看与想看 */
  const loadMyCollections = (): Promise<void> => {
    if (meLoad !== null) return meLoad;
    dispatch(meLoading());
    const pending = fetchMyCollections()
      .then(view => {
        dispatch(meLoaded(view));
      })
      .catch(error => {
        dispatch(meFailed(message(error)));
      })
      .finally(() => {
        meLoad = null;
      });
    meLoad = pending;
    return pending;
  };

  /** 在飞的订阅列表请求 */
  let subsLoad: Promise<void> | null = null;

  /** 读本地订阅；只读本机，不自动刷新 */
  const loadSubscriptions = (): Promise<void> => {
    if (subsLoad !== null) return subsLoad;
    dispatch(meSubscriptionsLoading());
    const pending = fetchSubscriptions()
      .then(view => {
        dispatch(meSubscriptionsLoaded(view.items));
      })
      .catch(error => {
        dispatch(meSubscriptionsFailed(message(error)));
      })
      .finally(() => {
        subsLoad = null;
      });
    subsLoad = pending;
    return pending;
  };

  /** 新增订阅；返回订阅项，表单据此就地反馈 */
  const addSubscription = async (payload: SubscriptionPayload): Promise<SubscriptionItem> => {
    dispatch(meBusy(`rule:${payload.bgmId}`, true));
    try {
      const item = await addSubscriptionRequest(payload);
      const current = state().me.subscriptions ?? [];
      const next = current.some(entry => entry.bgmId === item.bgmId)
        ? current.map(entry => (entry.bgmId === item.bgmId ? item : entry))
        : [item, ...current];
      dispatch(meSubscriptionsLoaded(next));
      await loadDownloads(true, true);
      return item;
    } finally {
      dispatch(meBusy(`rule:${payload.bgmId}`, false));
    }
  };

  /** 删除订阅；只停追踪，已有任务与文件保留 */
  const removeSubscription = async (bgmId: number): Promise<void> => {
    dispatch(meBusy(`rule:${bgmId}`, true));
    try {
      await removeSubscriptionRequest(bgmId);
      dispatch(
        meSubscriptionsLoaded(
          (state().me.subscriptions ?? []).filter(entry => entry.bgmId !== bgmId)
        )
      );
    } finally {
      dispatch(meBusy(`rule:${bgmId}`, false));
    }
  };

  /** 手动刷新前 10 条订阅 */
  const refreshSubscriptions = async (): Promise<SubscriptionRefreshView> => {
    dispatch(meBusy('sync', true));
    dispatch(meSubscriptionsLoading());
    try {
      const view = await refreshSubscriptionsRequest(10);
      dispatch(meSubscriptionsLoaded(view.items));
      await loadDownloads(true, true);
      return view;
    } catch (error) {
      dispatch(meSubscriptionsFailed(message(error)));
      throw error;
    } finally {
      dispatch(meBusy('sync', false));
    }
  };

  /** 在飞的下载数据请求 */
  let downloadsLoad: Promise<void> | null = null;

  /** 读下载设置、记录与进度 */
  const loadDownloads = (silent = false, fresh = false): Promise<void> => {
    if (downloadsLoad !== null) {
      return fresh ? downloadsLoad.then(() => loadDownloads(silent)) : downloadsLoad;
    }
    if (!silent) dispatch(meDownloadsLoading());
    const pending = fetchDownloads()
      .then(view => {
        dispatch(meDownloadsLoaded(view));
      })
      .catch(error => {
        dispatch(meDownloadsFailed(message(error)));
      })
      .finally(() => {
        downloadsLoad = null;
      });
    downloadsLoad = pending;
    return pending;
  };

  /** 等一条记录变成目标状态；超时交给下一轮轮询 */
  const waitForRecordStatus = async (
    releaseId: string,
    wanted: DownloadRecordStatus,
    timeoutMs: number
  ): Promise<void> => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const record = state().me.downloads?.records.find(item => item.releaseId === releaseId);
      if (record?.status === wanted) return;
      await new Promise(resolve => setTimeout(resolve, 500));
      await loadDownloads(true, true);
    }
  };

  /** 用已保存的设置检查一次连接，并把结果写回下载视图 */
  const checkDownloadConnection = async (): Promise<DownloadConnectionView> => {
    dispatch(meBusy('status', true));
    try {
      const connection = await checkDownloadStatusRequest();
      const current = state().me.downloads;
      if (current !== null) {
        dispatch(meDownloadsLoaded({ ...current, settings: { ...current.settings, connection } }));
      }
      return connection;
    } finally {
      dispatch(meBusy('status', false));
    }
  };

  /** 保存下载设置并写回连接状态 */
  const saveDownloadSettings = async (
    payload: DownloadSettingsPayload
  ): Promise<DownloadSettingsView> => {
    const settings = await saveDownloadSettingsRequest(payload);
    dispatch(noticeSet(settings.connection.message ?? '下载设置已保存。'));
    await loadDownloads(true, true);
    return settings;
  };

  /** 测试连接；结果只写回弹窗 */
  const testDownloadConnection = (
    payload: DownloadSettingsPayload
  ): Promise<DownloadConnectionView> => testDownloadConnectionRequest(payload);

  /** 手动推送一条资源；失败原因交给调用方就地展示 */
  const downloadRelease = async (
    bgmId: number,
    releaseId: string,
    meta?: { title?: string; image?: string | null }
  ): Promise<DownloadAddView> => {
    dispatch(meBusy(`add:${releaseId}`, true));
    try {
      const result = await addDownloadRequest(bgmId, releaseId, meta);
      await loadDownloads(true, true);
      return result;
    } finally {
      dispatch(meBusy(`add:${releaseId}`, false));
    }
  };

  /** 暂停一条任务 */
  const pauseDownload = async (releaseId: string): Promise<DownloadTaskView> => {
    dispatch(meBusy(`task:${releaseId}`, true));
    try {
      return await withMinBusy(
        (async () => {
          const result = await pauseDownloadRequest(releaseId);
          await loadDownloads(true, true);
          if (result.message === null && result.record.status !== 'paused') {
            await waitForRecordStatus(releaseId, 'paused', TASK_SETTLE_MS);
          }
          return result;
        })()
      );
    } finally {
      dispatch(meBusy(`task:${releaseId}`, false));
    }
  };

  /** 继续一条任务 */
  const resumeDownload = async (releaseId: string): Promise<DownloadTaskView> => {
    dispatch(meBusy(`task:${releaseId}`, true));
    try {
      return await withMinBusy(
        (async () => {
          const result = await resumeDownloadRequest(releaseId);
          await loadDownloads(true, true);
          if (result.message === null && result.record.status !== 'downloading') {
            await waitForRecordStatus(releaseId, 'downloading', TASK_SETTLE_MS);
          }
          return result;
        })()
      );
    } finally {
      dispatch(meBusy(`task:${releaseId}`, false));
    }
  };

  /** 重试一条失败任务 */
  const retryDownload = async (releaseId: string): Promise<DownloadAddView> => {
    dispatch(meBusy(`task:${releaseId}`, true));
    try {
      return await withMinBusy(
        (async () => {
          const result = await retryDownloadRequest(releaseId);
          await loadDownloads(true, true);
          return result;
        })()
      );
    } finally {
      dispatch(meBusy(`task:${releaseId}`, false));
    }
  };

  /** 在文件管理器里定位保存目录 */
  const revealDownload = async (releaseId: string): Promise<DownloadRevealView> => {
    dispatch(meBusy(`task:${releaseId}`, true));
    try {
      return await revealDownloadRequest(releaseId);
    } finally {
      dispatch(meBusy(`task:${releaseId}`, false));
    }
  };

  /** 移出一条任务；记录删除后刷新列表 */
  const removeDownload = async (
    releaseId: string,
    deleteFiles: boolean
  ): Promise<DownloadRemoveView> => {
    dispatch(meBusy(`remove:${releaseId}`, true));
    try {
      return await withMinBusy(
        (async () => {
          const result = await removeDownloadRequest(releaseId, deleteFiles);
          await loadDownloads(true, true);
          return result;
        })()
      );
    } finally {
      dispatch(meBusy(`remove:${releaseId}`, false));
    }
  };

  /** 修改订阅下载规则；返回检查结果供表单就地反馈 */
  const updateSubscriptionDownload = async (
    bgmId: number,
    rule: SubscriptionDownloadRule | null
  ): Promise<SubscriptionCheckView> => {
    dispatch(meBusy(`rule:${bgmId}`, true));
    try {
      const result = await updateSubscriptionDownloadRequest(bgmId, rule);
      const current = state().me.subscriptions ?? [];
      dispatch(
        meSubscriptionsLoaded(
          current.map(entry => (entry.bgmId === result.item.bgmId ? result.item : entry))
        )
      );
      await loadDownloads(true, true);
      return result;
    } finally {
      dispatch(meBusy(`rule:${bgmId}`, false));
    }
  };

  /** 立即检查一条订阅 */
  const checkSubscriptionNow = async (bgmId: number): Promise<SubscriptionCheckView> => {
    dispatch(meBusy(`check:${bgmId}`, true));
    try {
      const result = await checkSubscriptionRequest(bgmId);
      const current = state().me.subscriptions ?? [];
      dispatch(
        meSubscriptionsLoaded(
          current.map(entry => (entry.bgmId === result.item.bgmId ? result.item : entry))
        )
      );
      await loadDownloads(true, true);
      return result;
    } finally {
      dispatch(meBusy(`check:${bgmId}`, false));
    }
  };

  /** 读添加订阅弹窗的可选项 */
  const loadSubscriptionOptions = (bgmId: number): Promise<SubscriptionOptionsView> =>
    fetchSubscriptionOptions(bgmId);

  /** 读一部番剧当前可获取的资源 */
  const loadResources = (bgmId: number): Promise<ResourceListView> => fetchResourcesRequest(bgmId);

  /** 解析 AGE 在线播放目标 */
  const resolveAge = (
    request: AgeResolveRequest,
    signal?: AbortSignal
  ): Promise<AgeResolveResult> => resolveAgeRequest(request, signal);

  /** 预览规则命中的资源 */
  const previewSubscription = (
    bgmId: number,
    rule: SubscriptionDownloadRule
  ): Promise<SubscriptionPreviewView> => previewSubscriptionRequest({ bgmId, download: rule });

  /** 打开主页时复用收藏缓存，重新读取下载进度 */
  const openMe = (): void => {
    dispatch(meOpened());
    if (state().me.view === null) void loadMyCollections();
    if (state().me.subscriptions === null) void loadSubscriptions();
    void loadDownloads(state().me.downloads !== null).then(() => {
      const downloads = state().me.downloads;
      if (
        downloads?.settings.configured === true &&
        downloads.settings.connection.state === 'unknown'
      ) {
        void checkDownloadConnection().catch(() => {
          /* 连接状态读不到时保持中性 */
        });
      }
    });
  };

  /** 关闭主页 */
  const closeMe = (): void => {
    dispatch(meClosed());
  };

  return {
    loadModels,
    loadProviders,
    loadSessions,
    loadCommands,
    refreshCatalog,
    send,
    optimisticSend,
    newSession,
    resumeSession,
    pickSession: session => {
      void resumeSession(session).catch(() => {
        /* 失败已提示 */
      });
    },

    openSettings,
    loadMyCollections,
    loadSubscriptions,
    addSubscription,
    removeSubscription,
    refreshSubscriptions,
    loadDownloads,
    checkDownloadConnection,
    saveDownloadSettings,
    testDownloadConnection,
    downloadRelease,
    pauseDownload,
    resumeDownload,
    retryDownload,
    revealDownload,
    removeDownload,
    updateSubscriptionDownload,
    checkSubscriptionNow,
    loadSubscriptionOptions,
    loadResources,
    resolveAge,
    previewSubscription,
    openMe,
    closeMe,
    openCredentialPane: provider => {
      dispatch(credentialProviderSet(provider));
      dispatch(settingsOpened('credential'));
    },
    switchPane: pane => {
      dispatch(settingsOpened(pane));
    },
    closePane: () => {
      dispatch(settingsOpened(null));
    },
    closeSettings: () => {
      dispatch(settingsClosed());
    },
    toggleSidebar: () => {
      dispatch(collapsedToggled());
    },
    toggleSuggest: () => {
      dispatch(suggestEnabledSet(!state().ui.suggestEnabled));
    },
    togglePinned: sessionId => {
      const { pinned, archived } = state().ui;
      const was = pinned.includes(sessionId);
      dispatch(pinnedToggled(sessionId));
      dispatch(
        noticeSet(`${was ? '已取消置顶' : '已置顶'} · ${nameOf(sessionId)}`, {
          label: '撤销',
          before: { pinned, archived },
          kind: 'pin',
          sessionId
        })
      );
    },
    toggleArchived: sessionId => {
      const { pinned, archived } = state().ui;
      const was = archived.includes(sessionId);
      dispatch(archivedToggled(sessionId));
      dispatch(
        noticeSet(`${was ? '已移回对话' : '已归档'} · ${nameOf(sessionId)}`, {
          label: '撤销',
          before: { pinned, archived },
          kind: 'archive',
          sessionId
        })
      );
    },

    stopRound: () => {
      void cancelRound().catch(notifyOnly);
    },

    applyCredential: async (provider, key, persist) => {
      const result = await submitCredential(provider, key, persist);
      dispatch(
        noticeSet(
          persist
            ? `已为 ${provider} 保存密钥到本机${result.switched}。`
            : `已为 ${provider} 填入密钥，仅本次运行生效${result.switched}。`
        )
      );
      dispatch(credentialProviderSet(provider));
    },
    addCustomProvider: async payload => {
      const result = await addCustomProviderRequest(payload);
      await loadSettings().catch(() => {
        /* 失败时保留旧列表 */
      });
      dispatch(noticeSet(`已添加提供方 ${result.provider}（${result.modelCount} 个模型）。`));
      return result;
    },
    providerDetail: provider => providerDetailRequest(provider),
    loadProfile: () => fetchProfile(),
    saveProfile: async username => {
      const view = await saveProfileRequest(username);
      clearMeCache();
      dispatch(noticeSet(`已保存本人 Bangumi 账号：${view.username ?? ''}。`));
      if (state().me.open) void loadMyCollections();
      return view;
    },
    clearProfile: async () => {
      const view = await saveProfileRequest('');
      clearMeCache();
      dispatch(noticeSet('已清除本人 Bangumi 账号。'));
      if (state().me.open) void loadMyCollections();
      return view;
    },
    selectCredentialProvider: provider => {
      dispatch(credentialProviderSet(provider));
    },
    removeCustomProvider: async provider => {
      await removeCustomProviderRequest(provider);
      await loadSettings().catch(() => {
        /* 失败时保留旧列表 */
      });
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
    notice: text => {
      dispatch(noticeSet(text));
    },
    dismissNotice: () => {
      dispatch(noticeSet(null));
    },
    dismissProblem: () => {
      dispatch(problemSet(null));
    },
    undoNotice: () => {
      const action = state().ui.notice?.action;
      if (action === undefined) return;
      dispatch({ type: 'ui/sidebarRestored', before: action.before });
    },
    dismissSendFailure: () => {
      dispatch(sendFailureSet(null));
    },
    dismissSwitchFailure: () => {
      dispatch(switchFailureSet(null));
    },
    reconnect: () => {
      dispatch(connectionChanged('connecting'));
      dispatch(streamReconnect());
    }
  };
}
