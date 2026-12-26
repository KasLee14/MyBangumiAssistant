/**
 * 宿主 HTTP 接口
 *
 * 职责：封装全部宿主命令接口与事件流打开。
 * 边界：不做授权判定，判定留在宿主。
 */
import {
  API_PATHS,
  type InteractionRecordView,
  type NinePage,
  type RegressionCatalogView,
  type RegressionCheckRunView,
  type RegressionProgressView,
  type RegressionReportListView,
  type RegressionReportView,
  type RegressionResultsView,
  type RegressionResultView,
  type WorkSearch
} from '@bgm/contract';

import type { StreamHandlers, VisualRunPayload } from '../types/api';
import type {
  AgeResolveRequest,
  AgeResolveResult,
  ApiErrorView,
  CatalogRefreshView,
  ClearCredentialPayload,
  CommandsView,
  CredentialPayload,
  CredentialSaveView,
  CustomProviderPayload,
  CustomProviderView,
  DownloadAddPayload,
  DownloadAddView,
  DownloadConnectionView,
  DownloadRemoveView,
  DownloadRevealView,
  DownloadSettingsPayload,
  DownloadSettingsView,
  DownloadsView,
  DownloadTaskPayload,
  DownloadTaskView,
  DownloadVideo,
  LibraryDeleteResult,
  LibraryView,
  ModelPayload,
  ModelsView,
  MyCollectionsView,
  ProfilePayload,
  ProfileView,
  PromptCatalogView,
  ProviderDetailView,
  ProvidersView,
  ResourceListView,
  ResumeSessionPayload,
  ServerEvent,
  SessionsView,
  SubmitPayload,
  SubscriptionCheckView,
  SubscriptionDownloadRule,
  SubscriptionItem,
  SubscriptionOptionsView,
  SubscriptionPayload,
  SubscriptionPreviewPayload,
  SubscriptionPreviewView,
  SubscriptionRefreshView,
  SubscriptionsView,
  ThinkingPayload,
  ToolCatalogView,
  VisualCatalogView,
  VisualProgressView,
  VisualRunView
} from '../types/protocol';

/** 会话状态帧 */
type StateFrame = Extract<ServerEvent, { type: 'state' }>;

/** 页面加载时生成的身份 */
const clientId = crypto.randomUUID();
/** 当前会话 id */
let selectedSessionId = '';

/** 记住当前会话 */
export function rememberSession(id: string): void {
  selectedSessionId = id;
}

/** 请求头 */
function headers(): Record<string, string> {
  return { 'x-bgm-client': clientId, 'x-bgm-session': selectedSessionId };
}

/** 发 POST 请求，非 2xx 抛错 */
async function post<T, R = void>(path: string, body: T, signal?: AbortSignal): Promise<R> {
  const response = await fetch(`.${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers() },
    body: JSON.stringify(body),
    ...(signal === undefined ? {} : { signal })
  });
  if (response.ok) return (await response.json()) as R;
  throw await failure(response);
}

/** 发 GET 请求，非 2xx 抛错 */
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`.${path}`, {
    headers: { accept: 'application/json', ...headers() }
  });
  if (response.ok) return (await response.json()) as T;
  throw await failure(response);
}

/** 把错误响应翻成异常；宿主给的 message 优先 */
async function failure(response: Response): Promise<Error> {
  const info = (await response.json().catch(() => null)) as ApiErrorView | null;
  return new Error(info?.message ?? `请求失败（HTTP ${response.status}）。`);
}

/** 按类别和页码搜索公开作品 */
export function searchWorks(request: WorkSearch, signal: AbortSignal): Promise<NinePage> {
  return post<WorkSearch, NinePage>(API_PATHS.nineSearch, request, signal);
}

/** 获取可绘制的同源封面 */
export function readWorkCover(image: string, signal: AbortSignal): Promise<string> {
  return post<{ image: string }, string>(API_PATHS.nineCover, { image }, signal);
}

/** 扫描当前下载根目录 */
export function scanLibrary(signal: AbortSignal): Promise<LibraryView> {
  return post<null, LibraryView>(API_PATHS.libraryScan, null, signal);
}

/** 打开扫描到的视频所在目录 */
export function revealLibraryVideo(
  id: string
): Promise<{ opened: boolean; message: string | null }> {
  return post(API_PATHS.libraryReveal, { id });
}

/** 删除确认过的本地视频 */
export function deleteLibraryVideos(ids: string[]): Promise<LibraryDeleteResult> {
  return post<{ ids: string[] }, LibraryDeleteResult>(API_PATHS.libraryDelete, { ids });
}

/** 生成资源库视频地址 */
export function libraryUrl(id: string): string {
  return API_PATHS.libraryStream + '?' + new URLSearchParams({ id }).toString();
}

/** 列出已完成任务中的视频 */
export function downloadVideos(releaseId: string, signal: AbortSignal): Promise<DownloadVideo[]> {
  return post<DownloadTaskPayload, DownloadVideo[]>(
    API_PATHS.downloadVideos,
    { releaseId },
    signal
  );
}

/** 生成同源媒体地址 */
export function videoUrl(releaseId: string, id: string): string {
  return API_PATHS.downloadStream + '?' + new URLSearchParams({ releaseId, id }).toString();
}

/** 提交一条输入并带上追问开关 */
export function submitInput(input: string, suggest = true): Promise<void> {
  const payload: SubmitPayload = { input, suggest };
  return post(API_PATHS.submit, payload);
}

/** 取消当前轮 */
export function cancelRound(): Promise<void> {
  return post(API_PATHS.cancel, {});
}

/** 切换模型 */
export function selectModel(provider: string, model: string): Promise<void> {
  const payload: ModelPayload = { provider, model };
  return post(API_PATHS.model, payload);
}

/** 切换思考强度 */
export function selectThinkingLevel(level: ThinkingPayload['level']): Promise<void> {
  const payload: ThinkingPayload = { level };
  return post(API_PATHS.thinking, payload);
}

/** 新建会话，返回完整状态帧 */
export function createSession(): Promise<StateFrame> {
  return post<Record<string, never>, StateFrame>(API_PATHS.sessionNew, {});
}

/** 恢复指定会话，返回完整状态帧 */
export function resumeSession(session: { id: string; path: string }): Promise<StateFrame> {
  const payload: ResumeSessionPayload = {
    sessionId: session.id,
    ...(session.path ? { path: session.path } : {})
  };
  return post<ResumeSessionPayload, StateFrame>(API_PATHS.sessionResume, payload);
}

/** 注入模型密钥 */
export function submitCredential(
  provider: string,
  key: string,
  persist: boolean
): Promise<CredentialSaveView> {
  const payload: CredentialPayload = { provider, key, persist };
  return post<CredentialPayload, CredentialSaveView>(API_PATHS.credentials, payload);
}

/** 清除模型密钥 */
export function clearCredential(provider: string): Promise<void> {
  const payload: ClearCredentialPayload = { provider };
  return post(API_PATHS.credentialsClear, payload);
}

/** 读取可用模型 */
export function fetchModels(): Promise<ModelsView> {
  return get<ModelsView>(API_PATHS.models);
}

/** 读取提供方与凭据状态 */
export function fetchProviders(): Promise<ProvidersView> {
  return get<ProvidersView>(API_PATHS.providers);
}

/** 读取本机保存的本人 Bangumi 账号 */
export function fetchProfile(): Promise<ProfileView> {
  return get<ProfileView>(API_PATHS.profile);
}

/** 保存本人账号；空串表示清除 */
export function saveProfile(username: string): Promise<ProfileView> {
  const payload: ProfilePayload = { username };
  return post<ProfilePayload, ProfileView>(API_PATHS.profile, payload);
}

/** 读取本机账号的在看与想看 */
export function fetchMyCollections(): Promise<MyCollectionsView> {
  return get<MyCollectionsView>(API_PATHS.collections);
}

/** 读取本地订阅与 AniBT 快照 */
export function fetchSubscriptions(): Promise<SubscriptionsView> {
  return get<SubscriptionsView>(API_PATHS.subscriptions);
}

/** 新增订阅；宿主会拉一次 AniBT 存快照 */
export function addSubscription(payload: SubscriptionPayload): Promise<SubscriptionItem> {
  return post<SubscriptionPayload, SubscriptionItem>(API_PATHS.subscriptionAdd, payload);
}

/** 删除订阅；只删本机记录 */
export function removeSubscription(bgmId: number): Promise<{ removed: boolean }> {
  return post<{ bgmId: number }, { removed: boolean }>(API_PATHS.subscriptionRemove, { bgmId });
}

/** 手动刷新订阅；按上次检查时间从旧到新刷新前 limit 条 */
export function refreshSubscriptions(limit = 10): Promise<SubscriptionRefreshView> {
  return post<{ limit: number }, SubscriptionRefreshView>(API_PATHS.subscriptionRefresh, { limit });
}

/** 读取下载设置、记录与活跃任务 */
export function fetchDownloads(): Promise<DownloadsView> {
  return get<DownloadsView>(API_PATHS.downloads);
}

/** 用已保存的设置检查一次下载器连接 */
export function checkDownloadStatus(): Promise<DownloadConnectionView> {
  return post(API_PATHS.downloadStatus, {});
}

/** 保存下载设置并测试连接 */
export function saveDownloadSettings(
  payload: DownloadSettingsPayload
): Promise<DownloadSettingsView> {
  return post<DownloadSettingsPayload, DownloadSettingsView>(API_PATHS.downloadSettings, payload);
}

/** 测试下载连接；不落盘 */
export function testDownloadConnection(
  payload: DownloadSettingsPayload
): Promise<DownloadConnectionView> {
  return post<DownloadSettingsPayload, DownloadConnectionView>(API_PATHS.downloadTest, payload);
}

/** 手动推送一条资源到 qBittorrent */
export function addDownload(
  bgmId: number,
  releaseId: string,
  meta?: { title?: string; image?: string | null }
): Promise<DownloadAddView> {
  return post<DownloadAddPayload, DownloadAddView>(API_PATHS.downloadAdd, {
    bgmId,
    releaseId,
    ...meta
  });
}

/** 暂停一条任务 */
export function pauseDownload(releaseId: string): Promise<DownloadTaskView> {
  return post<DownloadTaskPayload, DownloadTaskView>(API_PATHS.downloadPause, { releaseId });
}

/** 继续一条任务 */
export function resumeDownload(releaseId: string): Promise<DownloadTaskView> {
  return post<DownloadTaskPayload, DownloadTaskView>(API_PATHS.downloadResume, { releaseId });
}

/** 重试一条失败任务 */
export function retryDownload(releaseId: string): Promise<DownloadAddView> {
  return post<DownloadTaskPayload, DownloadAddView>(API_PATHS.downloadRetry, { releaseId });
}

/** 在文件管理器里定位保存目录 */
export function revealDownload(releaseId: string): Promise<DownloadRevealView> {
  return post<DownloadTaskPayload, DownloadRevealView>(API_PATHS.downloadReveal, { releaseId });
}

/** 移出一条任务；deleteFiles 决定是否连文件一起删 */
export function removeDownload(
  releaseId: string,
  deleteFiles: boolean
): Promise<DownloadRemoveView> {
  return post<DownloadTaskPayload & { deleteFiles: boolean }, DownloadRemoveView>(
    API_PATHS.downloadRemove,
    { releaseId, deleteFiles }
  );
}

/** 修改订阅的自动下载规则 */
export function updateSubscriptionDownload(
  bgmId: number,
  download: SubscriptionDownloadRule | null
): Promise<SubscriptionCheckView> {
  return post<{ bgmId: number; download: SubscriptionDownloadRule | null }, SubscriptionCheckView>(
    API_PATHS.subscriptionUpdate,
    { bgmId, download }
  );
}

/** 立即检查一条订阅 */
export function checkSubscription(bgmId: number): Promise<SubscriptionCheckView> {
  return post<{ bgmId: number }, SubscriptionCheckView>(API_PATHS.subscriptionCheck, { bgmId });
}

/** 添加订阅弹窗的可选项 */
export function fetchSubscriptionOptions(bgmId: number): Promise<SubscriptionOptionsView> {
  return post<{ bgmId: number }, SubscriptionOptionsView>(API_PATHS.subscriptionOptions, { bgmId });
}

/** 一部番剧当前可获取的全部资源；与订阅无关 */
export function fetchResources(bgmId: number): Promise<ResourceListView> {
  return post<{ bgmId: number }, ResourceListView>(API_PATHS.subscriptionResources, { bgmId });
}

/** 解析 AGE 在线播放目标；只发送作品标识或关键词 */
export function resolveAge(
  request: AgeResolveRequest,
  signal?: AbortSignal
): Promise<AgeResolveResult> {
  return post<AgeResolveRequest, AgeResolveResult>(API_PATHS.ageResolve, request, signal);
}

/** 规则命中的资源预览 */
export function previewSubscription(
  payload: SubscriptionPreviewPayload
): Promise<SubscriptionPreviewView> {
  return post<SubscriptionPreviewPayload, SubscriptionPreviewView>(
    API_PATHS.subscriptionPreview,
    payload
  );
}

/** 读取历史会话列表 */
export function fetchSessions(): Promise<SessionsView> {
  return get<SessionsView>(API_PATHS.sessions);
}

/** 读取斜杠命令候选 */
export function fetchCommands(): Promise<CommandsView> {
  return get<CommandsView>(API_PATHS.commands);
}

/** 让宿主刷新一次模型目录；返回本次可用模型的变化 */
export function refreshCatalog(): Promise<CatalogRefreshView> {
  return post<Record<string, never>, CatalogRefreshView>(API_PATHS.catalogRefresh, {});
}

/** 添加一个 OpenAI 兼容的自定义提供方 */
export function addCustomProvider(payload: CustomProviderPayload): Promise<CustomProviderView> {
  return post<CustomProviderPayload, CustomProviderView>(API_PATHS.customProvider, payload);
}

/** 读取提供方详情：地址、模型清单与已保存密钥 */
export function providerDetail(provider: string): Promise<ProviderDetailView> {
  return post<{ provider: string }, ProviderDetailView>(API_PATHS.credentialDetail, { provider });
}

/** 删除一个自定义提供方 */
export function removeCustomProvider(provider: string): Promise<void> {
  return post<{ provider: string }, void>(API_PATHS.customProviderRemove, { provider });
}

/** 读取宿主工具目录 */
export function fetchTools(): Promise<ToolCatalogView> {
  return get<ToolCatalogView>(API_PATHS.tools);
}

/** 读取宿主提示词目录 */
export function fetchPrompts(): Promise<PromptCatalogView> {
  return get<PromptCatalogView>(API_PATHS.prompts);
}

/** 视觉用例清单缓存 */
let visualCasesCache: VisualCatalogView | null = null;

/** 读取视觉回归用例清单 */
export async function fetchVisualCases(): Promise<VisualCatalogView> {
  if (visualCasesCache !== null) return visualCasesCache;
  const view = await get<VisualCatalogView>(API_PATHS.visualCases);
  visualCasesCache = view;
  return view;
}

/** 让缓存作废：批准基线后「是否已有基线」会变 */
export function forgetVisualCases(): void {
  visualCasesCache = null;
}

/** 执行视觉回归；结果逐条写进进度，这里等整批结束 */
export function runVisualRegression(payload: VisualRunPayload): Promise<{ runs: VisualRunView[] }> {
  return post<VisualRunPayload, { runs: VisualRunView[] }>(API_PATHS.visualRun, payload);
}

/** 读视觉进度；session 时只返回本次结果 */
export function fetchVisualProgress(session = false): Promise<VisualProgressView> {
  return get<VisualProgressView>(`${API_PATHS.visualProgress}${session ? '?session=1' : ''}`);
}

/** 把一次执行的截图批准为基线 */
export function approveVisualBaseline(
  caseId: string,
  runId: string
): Promise<{ ok: boolean; message?: string }> {
  return post<{ caseId: string; runId: string }, { ok: boolean; message?: string }>(
    API_PATHS.visualApprove,
    { caseId, runId }
  );
}

/** 打开事件流，返回关闭函数 */
export function openStream(handlers: StreamHandlers): () => void {
  const source = new EventSource(`.${API_PATHS.events}?clientId=${encodeURIComponent(clientId)}`);
  handlers.onStatus('connecting');
  source.onopen = () => handlers.onStatus('online');
  source.onerror = () =>
    handlers.onStatus(source.readyState === EventSource.CONNECTING ? 'retrying' : 'offline');
  source.onmessage = event => {
    try {
      handlers.onFrame(JSON.parse(event.data as string) as ServerEvent);
    } catch {
      /* 忽略坏帧 */
    }
  };
  return () => source.close();
}

/** 只读工具的预设查询 */
export function requestSample(kind: string): Promise<unknown> {
  return post(API_PATHS.regressionSample, { kind });
}

/** 最近回归结果 */
export function fetchScenarioHistory(): Promise<InteractionRecordView[]> {
  return get(API_PATHS.interactionHistory);
}

/** 回归用例目录 */
export function fetchRegressionCases(): Promise<RegressionCatalogView> {
  return get(API_PATHS.regressionCases);
}

/** 恢复的检查项最近结果 */
export function fetchRegressionResults(): Promise<RegressionResultsView> {
  return get(API_PATHS.regressionResults);
}

/** 全量回归进度 */
export function fetchRegressionProgress(): Promise<RegressionProgressView> {
  return get(API_PATHS.regressionProgress);
}

/** 批次报告清单 */
export function fetchRegressionReports(): Promise<RegressionReportListView> {
  return get(API_PATHS.regressionReports);
}

/** 一份批次报告 */
export function fetchRegressionReport(id: string): Promise<RegressionReportView> {
  return get(API_PATHS.regressionReports + '?id=' + encodeURIComponent(id));
}

/** 跑选中的回归用例；不落批次报告 */
export function runRegressionCases(caseIds: string[]): Promise<{ rows: RegressionResultView[] }> {
  const payload = { caseIds, origin: window.location.origin };
  return post<typeof payload, { rows: RegressionResultView[] }>(API_PATHS.regressionRun, payload);
}

/** 跑选中的检查项；不落批次报告 */
export function runRegressionChecks(checkIds: string[]): Promise<RegressionCheckRunView> {
  const payload = { checkIds, origin: window.location.origin };
  return post<typeof payload, RegressionCheckRunView>(API_PATHS.regressionRun, payload);
}

/** 跑一次全量回归并落一份报告 */
export function runFullRegression(): Promise<RegressionReportView> {
  return post(API_PATHS.regressionFull, { origin: window.location.origin });
}

/** 用例场景示例图地址 */
export function sceneUrlOf(caseId: string): string {
  return '.' + API_PATHS.regressionScene + '?case=' + encodeURIComponent(caseId);
}

/** 视觉基线图地址 */
export function visualBaselineUrl(component: string, caseId: string): string {
  return (
    '.' +
    API_PATHS.visualBaseline +
    '?component=' +
    encodeURIComponent(component) +
    '&id=' +
    encodeURIComponent(caseId)
  );
}

/** 视觉执行产物地址 */
export function visualImageUrl(runId: string, name: string): string {
  return (
    '.' +
    API_PATHS.visualImage +
    '?run=' +
    encodeURIComponent(runId) +
    '&name=' +
    encodeURIComponent(name)
  );
}
