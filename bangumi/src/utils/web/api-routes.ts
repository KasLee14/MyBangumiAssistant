import type { IncomingMessage } from 'node:http';

import {
  API_PATHS,
  type AgeResolveRequest,
  type AgeResolveResult,
  type CatalogRefreshView,
  type CredentialSaveView,
  type CustomProviderView,
  type DownloadAddView,
  type DownloadConnectionView,
  type DownloadRemoveView,
  type DownloadRevealView,
  type DownloadScope,
  type DownloadSettingsPayload,
  type DownloadSettingsView,
  type DownloadTaskView,
  type ProfileView,
  type PromptCatalogView,
  type ProviderDetailView,
  type ResourceListView,
  type ServerEvent,
  type SubscriptionCheckView,
  type SubscriptionDownloadRule,
  type SubscriptionItem,
  type SubscriptionOptionsView,
  type SubscriptionPreviewPayload,
  type SubscriptionPreviewView,
  type SubscriptionRefreshView,
  type ThinkingLevelName,
  type ToolCatalogView
} from '@bgm/contract';

import { AppError } from '../error/index.js';
import { evalCatalog, type EvalToolRef } from './eval/index.js';
import { booleanValue, integerValue, objectValue, textList, textValue } from './http-input.js';
import { history } from './interaction/history.js';
import {
  INTERACTION_CASES,
  interactionCatalog,
  runInteractionCases,
  toInteractionRun
} from './interaction/index.js';
import { readWorkCover, searchWorks } from './nine.js';
import {
  listReports,
  readReport,
  regressionCatalog,
  progress as regressionProgress,
  regressionResults,
  runFullRegression,
  runRegressionCases,
  runRegressionChecks,
  sceneImage
} from './regression/index.js';
import type { WebSessionManager } from './session-manager.js';
import type { WebSession } from './session.js';
import {
  approveVisual,
  isLoopbackOrigin,
  pickCases,
  runVisualCases,
  VISUAL_TIMEOUT_MS,
  visualCatalog,
  visualProgress
} from './visual/index.js';
import { readBaseline, readRunFile } from './visual/store.js';

/** 启动时固定、整轮服务不变的目录视图。 */
export interface ApiEnv {
  readonly tools: ToolCatalogView;
  readonly prompts: PromptCatalogView;
  readonly evalToolRefs: readonly EvalToolRef[];
}

/** 命令处理需要的宿主侧依赖；`req` 只用来读请求头。 */
export interface ApiContext {
  sessions: WebSessionManager;
  instanceId: string;
  req: IncomingMessage;
  /** 本标签页身份；会话视图按它归档。 */
  clientId: string;
  /** 宿主自己的地址，视觉回归缺省打开它 */
  origin: string;
  /** 宿主访问令牌；只给视觉回归设 Cookie 用，不回给浏览器 */
  token: string;
  /** 目录视图：工具、提示词与评估用例的展示事实 */
  env: ApiEnv;
}

/** 会话级命令额外拿到归属会话。 */
export interface SessionApiContext extends ApiContext {
  session: WebSession;
}

/**
 * 命令结果：多数命令的成功结果是「没有事件」，`/api/session` 回一帧状态，
 * `/api/eval/run` 回一条评估结果。统一用 `unknown`，由调用方原样回给浏览器。
 */
export type ApiHandler = (context: ApiContext, body: unknown) => Promise<unknown>;
/** 客户端中断时取消选片和图片读取。 */
function cancellable(
  handler: (body: unknown, signal: AbortSignal) => Promise<unknown>
): ApiHandler {
  return async ({ req }, body) => {
    const controller = new AbortController();
    const abort = (): void => controller.abort();
    req.socket.once('close', abort);
    try {
      return await handler(body, controller.signal);
    } finally {
      req.socket.off('close', abort);
    }
  };
}
export type SessionApiHandler = (context: SessionApiContext, body: unknown) => Promise<unknown>;

/**
 * 不需要会话归属的命令：新建或切换会话本身，以及评估执行。
 *
 * 评估执行先在这里切出一个干净会话，再交给该会话跑脚本——所以它自己也还没拿到
 * `x-bgm-session`，只能放在全局表。
 */
export const GLOBAL_API_ROUTES: ReadonlyMap<string, ApiHandler> = new Map<string, ApiHandler>([
  [API_PATHS.sessionNew, handleSessionNew],
  [API_PATHS.sessionResume, handleSessionResume],
  [API_PATHS.catalogRefresh, handleCatalogRefresh],
  [API_PATHS.customProvider, handleCustomProvider],
  [API_PATHS.customProviderRemove, handleRemoveCustomProvider],
  [API_PATHS.subscriptionAdd, handleSubscriptionAdd],
  [API_PATHS.subscriptionRemove, handleSubscriptionRemove],
  [API_PATHS.subscriptionRefresh, handleSubscriptionRefresh],
  [API_PATHS.subscriptionUpdate, handleSubscriptionUpdate],
  [API_PATHS.subscriptionCheck, handleSubscriptionCheck],
  [API_PATHS.subscriptionOptions, handleSubscriptionOptions],
  [API_PATHS.subscriptionPreview, handleSubscriptionPreview],
  [API_PATHS.subscriptionResources, handleSubscriptionResources],
  [API_PATHS.ageResolve, handleAgeResolve],
  [API_PATHS.nineSearch, cancellable(searchWorks)],
  [API_PATHS.nineCover, cancellable(readWorkCover)],
  [API_PATHS.downloadStatus, handleDownloadStatus],
  [API_PATHS.downloadSettings, handleDownloadSettings],
  [API_PATHS.downloadTest, handleDownloadTest],
  [API_PATHS.downloadAdd, handleDownloadAdd],
  [API_PATHS.downloadPause, handleDownloadPause],
  [API_PATHS.downloadResume, handleDownloadResume],
  [API_PATHS.downloadRetry, handleDownloadRetry],
  [API_PATHS.libraryScan, ({ sessions }) => sessions.services.scanLibrary()],
  [
    API_PATHS.libraryReveal,
    ({ sessions }, body) =>
      sessions.services.revealLibraryVideo(
        textValue(objectValue(body, '打开所在文件夹').id, '文件标识', 64)
      )
  ],
  [
    API_PATHS.libraryDelete,
    ({ sessions }, body) =>
      sessions.services.deleteLibraryVideos(
        textList(objectValue(body, '删除视频').ids, '文件标识', 64)
      )
  ],
  [API_PATHS.downloadVideos, handleDownloadVideos],
  [API_PATHS.downloadReveal, handleDownloadReveal],
  [API_PATHS.downloadRemove, handleDownloadRemove],
  [API_PATHS.evalRun, handleEvalRun],
  [API_PATHS.visualRun, handleVisualRun],
  [API_PATHS.visualApprove, handleVisualApprove],
  [
    API_PATHS.regressionSession,
    ({ sessions, clientId }, body) =>
      sessions.regressionSession(
        clientId,
        booleanValue(objectValue(body, '流程会话').close, '释放会话')
      )
  ],
  [
    API_PATHS.regressionSample,
    ({ sessions, clientId }, body) =>
      sessions
        .selected(clientId)
        .regressionSample(textValue(objectValue(body, '组件请求').kind, '组件', 64))
  ],
  [API_PATHS.interactionRun, handleInteractionRun],
  [API_PATHS.regressionRun, handleRegressionRun],
  [API_PATHS.regressionFull, handleRegressionFull]
]);

/**
 * 会话级命令表：只做 `pathname → handler` 的映射，参数校验与业务调用都在 handler 里。
 *
 * 归属会话由 `session` 固定，**不能在 handler 里改用「当前查看的会话」**：请求发出后用户
 * 可能已经切走，同一次请求必须落到发出时的会话上。
 */
export const SESSION_API_ROUTES: ReadonlyMap<string, SessionApiHandler> = new Map<
  string,
  SessionApiHandler
>([
  [API_PATHS.submit, handleSubmit],
  [API_PATHS.cancel, handleCancel],
  [API_PATHS.model, handleModel],
  [API_PATHS.thinking, handleThinking],
  [API_PATHS.credentials, handleCredentials],
  [API_PATHS.credentialsClear, handleClearCredentials],
  [API_PATHS.credentialDetail, handleProviderDetail],
  [API_PATHS.profile, handleProfile]
]);

/** 新建会话，并把完整快照回给浏览器。 */
async function handleSessionNew({
  sessions,
  instanceId,
  clientId
}: ApiContext): Promise<ServerEvent> {
  await sessions.select(clientId, 'new');
  return stateFrame(sessions, instanceId, clientId);
}

/** 恢复指定会话，并把完整快照回给浏览器。 */
async function handleSessionResume(
  { sessions, instanceId, clientId }: ApiContext,
  body: unknown
): Promise<ServerEvent> {
  const payload = objectValue(body, '恢复会话');
  await sessions.select(clientId, 'resume', {
    id: textValue(payload.sessionId, '会话 ID', 80),
    ...(payload.path === undefined ? {} : { path: textValue(payload.path, '会话路径', 4096) })
  });
  return stateFrame(sessions, instanceId, clientId);
}

/** 选中会话的完整状态帧。 */
function stateFrame(
  sessions: WebSessionManager,
  instanceId: string,
  clientId: string
): ServerEvent {
  const { items, ...state } = sessions.selected(clientId).snapshot();
  return { type: 'state', instanceId, revision: sessions.revision, full: true, items, state };
}

/** 刷新模型目录：浏览器打开模型选择前调用，宿主负责联网、节流与超时。 */
async function handleCatalogRefresh({ sessions }: ApiContext): Promise<CatalogRefreshView> {
  return await sessions.services.refreshCatalog();
}

/** 添加自定义提供方：只接受 OpenAI 兼容的中转站，提供方 id 由宿主从主机名派生。 */
async function handleCustomProvider(
  { sessions }: ApiContext,
  body: unknown
): Promise<CustomProviderView> {
  const payload = objectValue(body, '自定义提供方');
  return await sessions.services.addCustomProvider({
    ...(payload.id === undefined ? {} : { id: textValue(payload.id, '提供方', 200) }),
    baseUrl: textValue(payload.baseUrl, 'Base URL', 2048),
    models: textList(payload.models, '模型名', 200),
    key: textValue(payload.key, 'API Key', 4000),
    persist: payload.persist === undefined ? false : booleanValue(payload.persist, '保存到本机')
  });
}

/** 删除自定义提供方：清掉 models.json 定义与本机密钥。 */
async function handleRemoveCustomProvider(
  { sessions }: ApiContext,
  body: unknown
): Promise<undefined> {
  const payload = objectValue(body, '删除自定义提供方');
  await sessions.services.removeCustomProvider(textValue(payload.provider, '提供方', 200));
  return undefined;
}

/** 提交一条输入；上限 8000 字防止误贴大段文本。 */
async function handleSubmit(
  { session }: SessionApiContext,
  body: unknown
): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '提交内容');
  const suggest = payload.suggest === undefined ? true : booleanValue(payload.suggest, '追问推荐');
  await session.submit(textValue(payload.input, '输入', 8000), suggest);
  return undefined;
}

/** 停止当前轮。 */
async function handleCancel({ session }: SessionApiContext): Promise<ServerEvent | undefined> {
  await session.cancel();
  return undefined;
}

/** 切换模型，并写成本机默认模型。 */
async function handleModel(
  { session }: SessionApiContext,
  body: unknown
): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '模型选择');
  await session.setModel(
    textValue(payload.provider, '提供方', 200),
    textValue(payload.model, '模型', 200)
  );
  return undefined;
}

/** 切换思考强度；级别由宿主按当前模型的可用列表校验，浏览器提交的字符串不作数。 */
async function handleThinking(
  { session }: SessionApiContext,
  body: unknown
): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '思考强度');
  session.setThinkingLevel(textValue(payload.level, '思考强度', 20) as ThinkingLevelName);
  return undefined;
}

/** 注入模型密钥：默认只用于本次运行，`persist` 为 true 才写入本机 Pi 凭据存储。 */
async function handleCredentials(
  { sessions, clientId }: ApiContext,
  body: unknown
): Promise<CredentialSaveView> {
  const payload = objectValue(body, '模型密钥');
  // 长度上限防止误贴大段文本。
  const persist =
    payload.persist === undefined ? false : booleanValue(payload.persist, '保存到本机');
  await sessions.services.setCredential(
    textValue(payload.provider, '提供方', 200),
    textValue(payload.key, 'API Key', 4000),
    persist
  );
  sessions.notifySettingsChange();
  return { switched: await sessions.applyModelFallback(clientId) };
}

/** 清除本机保存的模型密钥。 */
async function handleClearCredentials(
  { sessions }: SessionApiContext,
  body: unknown
): Promise<unknown> {
  const payload = objectValue(body, '清除模型密钥');
  await sessions.services.clearCredential(textValue(payload.provider, '提供方', 200));
  sessions.notifySettingsChange();
  return undefined;
}

/** 读回提供方详情：地址、模型清单与已保存密钥，供配置弹窗回填。 */
async function handleProviderDetail(
  { sessions }: ApiContext,
  body: unknown
): Promise<ProviderDetailView> {
  const payload = objectValue(body, '提供方详情');
  return await sessions.services.providerDetail(textValue(payload.provider, '提供方', 200));
}

/** 保存本人 Bangumi 账号；空串表示清除，只写本机文件、不联网校验。 */
async function handleProfile({ sessions }: ApiContext, body: unknown): Promise<ProfileView> {
  const payload = objectValue(body, '本人账号');
  const username = textValue(payload.username, 'Bangumi 用户名', 100, true).trim();
  return username === ''
    ? sessions.services.clearProfile()
    : sessions.services.setProfile(username);
}

/** 新增订阅：bgmId 必填，名称与封面缺省时按空串处理。 */
async function handleSubscriptionAdd(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionItem> {
  const payload = objectValue(body, '新增订阅');
  const download =
    payload.download === undefined
      ? undefined
      : payload.download === null
        ? null
        : downloadRuleOf(payload.download);
  return await sessions.services.addSubscription({
    bgmId: integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000),
    ...(payload.name === undefined ? {} : { name: textValue(payload.name, '名称', 200, true) }),
    ...(payload.nameCn === undefined
      ? {}
      : { nameCn: textValue(payload.nameCn, '中文名', 200, true) }),
    ...(payload.image === undefined
      ? {}
      : { image: payload.image === null ? null : textValue(payload.image, '封面地址', 2048) }),
    ...(download === undefined ? {} : { download })
  });
}

/** 取可空文本；空串与 null 都归一成 null。 */
function nullableText(value: unknown, label: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  const text = textValue(value, label, max, true).trim();
  return text === '' ? null : text;
}

/** 合法下载范围 */
const DOWNLOAD_SCOPES: readonly DownloadScope[] = ['future', 'latest', 'from'];

/** 把请求体里的规则校验成 SubscriptionDownloadRule。 */
function downloadRuleOf(value: unknown): SubscriptionDownloadRule {
  const payload = objectValue(value, '下载规则');
  const scope = textValue(payload.scope, '下载范围', 20) as DownloadScope;
  if (!DOWNLOAD_SCOPES.includes(scope)) {
    throw new AppError('INVALID_INPUT', '下载范围只能是 future、latest 或 from。');
  }
  return {
    enabled: payload.enabled === undefined ? true : booleanValue(payload.enabled, '自动下载'),
    groupName: nullableText(payload.groupName, '字幕组', 200),
    resolution: nullableText(payload.resolution, '分辨率', 40),
    subtitle: nullableText(payload.subtitle, '字幕类型', 40),
    scope,
    startEpisode:
      payload.startEpisode === undefined || payload.startEpisode === null
        ? null
        : integerValue(payload.startEpisode, '起始集数', 1, 9999),
    savePath: nullableText(payload.savePath, '保存目录', 2048),
    includeKeywords:
      payload.includeKeywords === undefined
        ? ''
        : textValue(payload.includeKeywords, '包含关键词', 500, true),
    excludeKeywords:
      payload.excludeKeywords === undefined
        ? ''
        : textValue(payload.excludeKeywords, '排除关键词', 500, true)
  };
}

/** 把请求体里的下载设置校验成入参；密码缺省表示不改。 */
function downloadSettingsOf(body: unknown): DownloadSettingsPayload {
  const payload = objectValue(body, '下载设置');
  return {
    baseUrl: textValue(payload.baseUrl, 'qBittorrent 地址', 2048),
    username: textValue(payload.username, '用户名', 200, true),
    ...(payload.password === undefined
      ? {}
      : { password: textValue(payload.password, '密码', 4000, true) }),
    downloadRoot: textValue(payload.downloadRoot, '下载根目录', 2048),
    category: textValue(payload.category, '下载分类', 64, true),
    autoCheckEnabled: booleanValue(payload.autoCheckEnabled, '自动检查'),
    checkIntervalMinutes: integerValue(payload.checkIntervalMinutes, '检查间隔', 5, 1440),
    checkOnStartup: booleanValue(payload.checkOnStartup, '启动时检查')
  };
}

/** 修改订阅的自动下载规则。 */
async function handleSubscriptionUpdate(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionCheckView> {
  const payload = objectValue(body, '修改订阅下载规则');
  const bgmId = integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000);
  const rule = payload.download === null ? null : downloadRuleOf(payload.download);
  return await sessions.services.updateSubscriptionDownload(bgmId, rule);
}

/** 立即检查一条订阅。 */
async function handleSubscriptionCheck(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionCheckView> {
  const payload = objectValue(body, '立即检查');
  const bgmId = integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000);
  return await sessions.services.checkSubscription(bgmId);
}

/** 添加订阅弹窗的可选项。 */
async function handleSubscriptionOptions(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionOptionsView> {
  const payload = objectValue(body, '订阅选项');
  const bgmId = integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000);
  return await sessions.services.subscriptionOptions(bgmId);
}

/** 规则命中的资源预览。 */
async function handleSubscriptionPreview(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionPreviewView> {
  const payload = objectValue(body, '规则预览');
  const request: SubscriptionPreviewPayload = {
    bgmId: integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000),
    download: downloadRuleOf(payload.download)
  };
  return await sessions.services.subscriptionPreview(request);
}

/** 保存下载设置。 */
async function handleDownloadSettings(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadSettingsView> {
  return await sessions.services.saveDownloadSettings(downloadSettingsOf(body));
}

/** 测试下载连接；用表单当前值，不落盘。 */
async function handleDownloadTest(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadConnectionView> {
  return await sessions.services.testDownloadConnection(downloadSettingsOf(body));
}

/** 手动推送一条资源到 qBittorrent。 */
async function handleDownloadAdd(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadAddView> {
  const payload = objectValue(body, '添加下载');
  const title =
    payload.title === undefined ? undefined : textValue(payload.title, '番剧名', 200, true);
  const image =
    payload.image === undefined
      ? undefined
      : payload.image === null
        ? null
        : textValue(payload.image, '封面地址', 2048);
  return await sessions.services.addDownload(
    integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000),
    textValue(payload.releaseId, '资源 ID', 120),
    { ...(title === undefined ? {} : { title }), ...(image === undefined ? {} : { image }) }
  );
}

/** 一部番剧当前可获取的全部资源；与订阅无关。 */
async function handleSubscriptionResources(
  { sessions }: ApiContext,
  body: unknown
): Promise<ResourceListView> {
  const payload = objectValue(body, '资源列表');
  return await sessions.services.resourceView(
    integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000)
  );
}

/** 校验 AGE 解析请求体；只接受明确的三种意图。 */
function ageResolveRequestOf(body: unknown): AgeResolveRequest {
  const payload = objectValue(body, 'AGE 解析');
  const mode = textValue(payload.mode, '查询方式', 16);
  const bgmId = integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000);
  if (mode === 'auto') {
    const nameCn =
      payload.nameCn === undefined ? '' : textValue(payload.nameCn, '中文名', 200, true);
    const name = payload.name === undefined ? '' : textValue(payload.name, '原名', 200, true);
    const year =
      payload.year === undefined || payload.year === null
        ? null
        : integerValue(payload.year, '年份', 1900, 2100);
    return { mode: 'auto', bgmId, nameCn, name, year };
  }
  if (mode === 'search') {
    return {
      mode: 'search',
      bgmId,
      keyword: textValue(payload.keyword, '关键词', 200, true)
    };
  }
  if (mode === 'select') {
    const ageId = textValue(payload.ageId, 'AGE 条目 ID', 20);
    if (!/^\d{1,12}$/.test(ageId)) {
      throw new AppError('INVALID_INPUT', 'AGE 条目 ID 必须是数字。');
    }
    return { mode: 'select', bgmId, ageId };
  }
  throw new AppError('INVALID_INPUT', '查询方式只能是 auto、search 或 select。');
}

/** AGE 在线播放解析；只接收作品标识或关键词，不接收任意地址。 */
async function handleAgeResolve(
  { sessions }: ApiContext,
  body: unknown
): Promise<AgeResolveResult> {
  return await sessions.services.resolveAge(ageResolveRequestOf(body));
}

/** 用已保存的设置检查一次下载器连接。 */
async function handleDownloadStatus({ sessions }: ApiContext): Promise<DownloadConnectionView> {
  return await sessions.services.downloadStatus();
}

/** 暂停一条任务。 */
async function handleDownloadPause(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadTaskView> {
  const payload = objectValue(body, '暂停任务');
  return await sessions.services.pauseDownload(textValue(payload.releaseId, '资源 ID', 120));
}

/** 继续一条任务。 */
async function handleDownloadResume(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadTaskView> {
  const payload = objectValue(body, '继续任务');
  return await sessions.services.resumeDownload(textValue(payload.releaseId, '资源 ID', 120));
}

/** 重试一条失败任务。 */
async function handleDownloadRetry(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadAddView> {
  const payload = objectValue(body, '重试任务');
  return await sessions.services.retryDownload(textValue(payload.releaseId, '资源 ID', 120));
}

async function handleDownloadVideos({ sessions }: ApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '本地播放');
  return sessions.services.downloadVideos(textValue(payload.releaseId, '资源 ID', 120));
}

/** 在文件管理器里定位保存目录。 */
async function handleDownloadReveal(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadRevealView> {
  const payload = objectValue(body, '查看保存目录');
  return sessions.services.revealDownload(textValue(payload.releaseId, '资源 ID', 120));
}

/** 移出一条任务；是否删文件由弹窗里的勾选项决定。 */
async function handleDownloadRemove(
  { sessions }: ApiContext,
  body: unknown
): Promise<DownloadRemoveView> {
  const payload = objectValue(body, '移出任务');
  const deleteFiles =
    payload.deleteFiles === undefined ? false : booleanValue(payload.deleteFiles, '删除文件');
  return await sessions.services.removeDownload(
    textValue(payload.releaseId, '资源 ID', 120),
    deleteFiles
  );
}

/** 删除订阅；只删本地记录。 */
async function handleSubscriptionRemove(
  { sessions }: ApiContext,
  body: unknown
): Promise<{ removed: boolean }> {
  const payload = objectValue(body, '删除订阅');
  const bgmId = integerValue(payload.bgmId, 'Bangumi 条目 ID', 1, 10_000_000);
  return { removed: sessions.services.removeSubscription(bgmId) };
}

/** 手动刷新订阅：按上次检查时间从旧到新，刷新前 `limit` 条。 */
async function handleSubscriptionRefresh(
  { sessions }: ApiContext,
  body: unknown
): Promise<SubscriptionRefreshView> {
  const payload = objectValue(body, '刷新订阅');
  const limit = payload.limit === undefined ? 10 : integerValue(payload.limit, '刷新条数', 1, 30);
  return await sessions.services.refreshSubscriptions(limit);
}

/**
 * 执行一条评估用例。
 *
 * 先切到一个干净会话（复用未使用的草稿，没有就新建），再在该会话里按脚本跑：
 * 测试对话落进单独会话，用户正在看的那一段不被写脏。结果直接作为响应体回给浏览器，
 * 不写进事件流——测试台的结果不属于对话内容。
 */
async function handleEvalRun({ sessions, clientId }: ApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '评估执行');
  const caseId = textValue(payload.caseId, '用例 ID', 120);
  await sessions.select(clientId, 'new');
  return await sessions.selected(clientId).runEvalCase(caseId);
}

/** 取一组用例 ID；缺省表示全部。 */
function caseIdsOf(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new AppError('INVALID_INPUT', '用例清单必须是数组。');
  return value.map(item => textValue(item, '用例 ID', 120));
}

/**
 * 执行视觉回归。
 *
 * 页面地址缺省用宿主自己服务的构建产物；开发服务器（Vite）在别的端口时由浏览器传上来，
 * 但只接受回环地址——这个参数会直接进 `page.goto`，不能允许任意外部域名。
 */
async function handleVisualRun({ origin, token }: ApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '视觉执行');
  const target = payload.origin === undefined ? origin : textValue(payload.origin, '页面地址', 200);
  if (!isLoopbackOrigin(target))
    throw new AppError('INVALID_INPUT', '视觉回归只允许打开本机回环页面。');
  const reset = payload.reset === undefined ? true : booleanValue(payload.reset, '清空上一批结果');
  const only = caseIdsOf(payload.caseIds);
  const runs = await runVisualCases(pickCases(only), {
    origin: target,
    timeoutMs: VISUAL_TIMEOUT_MS,
    reset,
    record: only === undefined,
    token
  });
  return { runs };
}

/** 把一次执行的截图批准为基线。 */
async function handleVisualApprove(_context: ApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '视觉批准');
  return approveVisual(
    textValue(payload.caseId, '用例 ID', 120),
    textValue(payload.runId, '执行 ID', 120)
  );
}

/**
 * 执行交互回归。
 *
 * 与视觉执行一样只接受回环地址；把宿主令牌交给浏览器，受保护的测试页才打得开。
 */
async function handleInteractionRun(
  { origin, token }: ApiContext,
  body: unknown
): Promise<unknown> {
  const payload = objectValue(body, '交互执行');
  const target = payload.origin === undefined ? origin : textValue(payload.origin, '页面地址', 200);
  if (!isLoopbackOrigin(target)) {
    throw new AppError('INVALID_INPUT', '交互回归只允许打开本机回环页面。');
  }
  const only = caseIdsOf(payload.caseIds);
  const selected =
    only === undefined
      ? INTERACTION_CASES.filter(item => !item.mode)
      : INTERACTION_CASES.filter(item => only.includes(item.id));
  if (!selected.length || only?.some(id => !selected.some(item => item.id === id)))
    throw new AppError('INVALID_INPUT', '存在未知的回归用例');
  const runs = await runInteractionCases({ origin: target, timeoutMs: 60_000, token }, selected);
  return { runs: runs.map(toInteractionRun) };
}

/** 回归页回传的页面地址：缺省用宿主自己，其他只接受回环地址。 */
function regressionOrigin(origin: string, body: Record<string, unknown>): string {
  const target = body.origin === undefined ? origin : textValue(body.origin, '页面地址', 200);
  if (!isLoopbackOrigin(target)) {
    throw new AppError('INVALID_INPUT', '回归测试只允许打开本机回环页面。');
  }
  return target;
}

/** 只跑选中的检查项或原始用例；不落批次报告。 */
async function handleRegressionRun({ origin, token }: ApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '回归执行');
  const target = regressionOrigin(origin, payload);
  const checkIds = caseIdsOf(payload.checkIds);
  if (checkIds !== undefined) {
    if (checkIds.length === 0) throw new AppError('INVALID_INPUT', '没有选中检查项。');
    return await runRegressionChecks(checkIds, { origin: target, timeoutMs: 60_000, token });
  }
  const only = caseIdsOf(payload.caseIds);
  if (only === undefined || only.length === 0)
    throw new AppError('INVALID_INPUT', '没有选中用例。');
  const rows = await runRegressionCases(only, { origin: target, timeoutMs: 60_000, token });
  return { rows };
}

/** 跑一次全量回归并落一份批次报告。 */
async function handleRegressionFull(
  { origin, token }: ApiContext,
  body: unknown
): Promise<unknown> {
  const payload = objectValue(body, '全量回归');
  const target = regressionOrigin(origin, payload);
  return await runFullRegression({ origin: target, timeoutMs: 60_000, token });
}

/** GET 响应：由 HTTP 层按类型写回。 */
export type GetResult =
  | { readonly kind: 'json'; readonly body: unknown }
  | { readonly kind: 'text'; readonly status: number; readonly body: string }
  | { readonly kind: 'png'; readonly bytes: Buffer };

/** GET 处理：查询串与会话头都在 context 里；`clientId` 由 handler 按需取，静态图不带它。 */
export interface GetContext {
  readonly sessions: WebSessionManager;
  readonly instanceId: string;
  readonly req: IncomingMessage;
  readonly origin: string;
  readonly token: string;
  readonly env: ApiEnv;
  readonly url: URL;
}

export type GetHandler = (context: GetContext) => Promise<GetResult> | GetResult;

/** 取本标签页身份；没有该请求头的端点不调用它。 */
function clientOf({ req }: GetContext): string {
  return textValue(req.headers['x-bgm-client'], '浏览器 ID', 80);
}

/** 取「请求头指定会话，否则本标签页查看的会话」。 */
function sessionOf(context: GetContext): WebSession {
  const id = context.req.headers['x-bgm-session'];
  return id === undefined
    ? context.sessions.selected(clientOf(context))
    : context.sessions.get(textValue(id, '会话 ID', 80));
}

/** 历史会话列表与斜杠命令都要扫会话，放在这里与 POST 表分开。 */
const GET_TABLE: [string, GetHandler][] = [
  [API_PATHS.state, context => ({ kind: 'json', body: sessionOf(context).snapshot() })],
  [
    API_PATHS.models,
    async context => ({ kind: 'json', body: await context.sessions.models(clientOf(context)) })
  ],
  [
    API_PATHS.providers,
    async context => ({ kind: 'json', body: await context.sessions.providers(clientOf(context)) })
  ],
  [API_PATHS.profile, context => ({ kind: 'json', body: context.sessions.services.profileView() })],
  [
    API_PATHS.collections,
    async context => ({ kind: 'json', body: await context.sessions.services.collectionsView() })
  ],
  [
    API_PATHS.subscriptions,
    context => ({ kind: 'json', body: context.sessions.services.subscriptionsView() })
  ],
  [
    API_PATHS.downloads,
    async context => ({ kind: 'json', body: await context.sessions.services.downloadView() })
  ],
  [
    API_PATHS.sessions,
    async context => ({ kind: 'json', body: await context.sessions.sessionList(clientOf(context)) })
  ],
  [
    API_PATHS.commands,
    async context => ({ kind: 'json', body: await context.sessions.commands(clientOf(context)) })
  ],
  [API_PATHS.tools, ({ env }) => ({ kind: 'json', body: env.tools })],
  [API_PATHS.prompts, ({ env }) => ({ kind: 'json', body: env.prompts })],
  [API_PATHS.evalCases, ({ env }) => ({ kind: 'json', body: evalCatalog(env.evalToolRefs) })],
  [
    API_PATHS.evalProgress,
    context => ({ kind: 'json', body: sessionOf(context).evalProgressView() })
  ],
  [API_PATHS.interactionHistory, () => ({ kind: 'json', body: history() })],
  [API_PATHS.visualCases, () => ({ kind: 'json', body: visualCatalog() })],
  [
    API_PATHS.interactionCases,
    ({ url }) => ({
      kind: 'json',
      body: interactionCatalog(url.searchParams.get('template') ?? '')
    })
  ],
  [
    API_PATHS.visualProgress,
    ({ url }) => ({
      kind: 'json',
      body: visualProgress({ sessionOnly: url.searchParams.get('session') === '1' })
    })
  ],
  [API_PATHS.regressionCases, () => ({ kind: 'json', body: regressionCatalog() })],
  [API_PATHS.regressionResults, () => ({ kind: 'json', body: { results: regressionResults() } })],
  [API_PATHS.regressionProgress, () => ({ kind: 'json', body: regressionProgress() })],
  [
    API_PATHS.regressionReports,
    ({ url }) => {
      const id = url.searchParams.get('id');
      if (id === null || id === '') return { kind: 'json', body: { reports: listReports() } };
      const found = readReport(id);
      return found === undefined
        ? { kind: 'text', status: 404, body: '找不到这份回归报告。' }
        : { kind: 'json', body: found };
    }
  ],
  [
    API_PATHS.regressionScene,
    ({ url }) => {
      const caseId = url.searchParams.get('case') ?? '';
      if (!/^[A-Za-z0-9@_-]+$/.test(caseId)) {
        return { kind: 'text', status: 400, body: '示例图参数不合法。' };
      }
      const bytes = sceneImage(caseId);
      return bytes === undefined
        ? { kind: 'text', status: 404, body: '还没有场景示例图。' }
        : { kind: 'png', bytes };
    }
  ],
  [
    API_PATHS.visualBaseline,
    ({ url }) => {
      const component = url.searchParams.get('component') ?? '';
      const caseId = url.searchParams.get('id') ?? '';
      if (!/^[A-Za-z0-9_-]+$/.test(component) || !/^[A-Za-z0-9@_-]+$/.test(caseId)) {
        return { kind: 'text', status: 400, body: '基线参数不合法。' };
      }
      const bytes = readBaseline(component, caseId);
      return bytes === undefined
        ? { kind: 'text', status: 404, body: '还没有基线图。' }
        : { kind: 'png', bytes };
    }
  ],
  [
    API_PATHS.visualImage,
    ({ url }) => {
      const bytes = readRunFile(
        url.searchParams.get('run') ?? '',
        url.searchParams.get('name') ?? ''
      );
      return bytes === undefined
        ? { kind: 'text', status: 404, body: '找不到这张截图。' }
        : { kind: 'png', bytes };
    }
  ]
];

/** GET 与 POST 共用一张查找表：键是纯 pathname，方法由 HTTP 层先分流。 */
export const GET_API_ROUTES: ReadonlyMap<string, GetHandler> = new Map(GET_TABLE);
