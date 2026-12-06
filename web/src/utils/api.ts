/**
 * 宿主 HTTP 接口
 *
 * 职责：封装全部宿主命令接口与事件流打开。
 * 边界：不做授权判定，判定留在宿主。
 */
import { API_PATHS } from '@bgm/contract';
import type {
  ApiErrorView, CatalogRefreshView, ClearCredentialPayload, CommandsView, CredentialPayload,
  CredentialSaveView,
  CustomProviderPayload, CustomProviderView,
  EvalCatalogView, EvalProgressView, EvalRunView,
  ModelPayload, ModelsView, MyCollectionsView, ProfilePayload, ProfileView, PromptCatalogView, ProviderDetailView, ProvidersView, ResumeSessionPayload,
  ServerEvent, SessionsView, SubmitPayload,
  ThinkingPayload, ToolCatalogView, VisualCatalogView, VisualProgressView, VisualRunView,
} from '../types/protocol';
import type { StreamHandlers } from '../types/api';
import type { VisualRunPayload } from '../types/api';

/** 会话状态帧 */
type StateFrame = Extract<ServerEvent, { type: 'state' }>;

/** 页面加载时生成的身份 */
const clientId = crypto.randomUUID();
/** 当前会话 id */
let selectedSessionId = '';

/** 记住当前会话 */
export function rememberSession(id: string): void { selectedSessionId = id; }

/** 请求头 */
function headers(): Record<string, string> {
  return { 'x-bgm-client': clientId, 'x-bgm-session': selectedSessionId };
}

/** 发 POST 请求，非 2xx 抛错 */
async function post<T, R = void>(path: string, body: T): Promise<R> {
  const response = await fetch(`.${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers() },
    body: JSON.stringify(body),
  });
  if (response.ok) return await response.json() as R;
  const info = await response.json().catch(() => null) as ApiErrorView | null;
  throw new Error(info?.message ?? `请求失败（HTTP ${response.status}）。`);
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
    ...(session.path ? { path: session.path } : {}),
  };
  return post<ResumeSessionPayload, StateFrame>(API_PATHS.sessionResume, payload);
}

/** 注入模型密钥 */
export function submitCredential(provider: string, key: string, persist: boolean): Promise<CredentialSaveView> {
  const payload: CredentialPayload = { provider, key, persist };
  return post<CredentialPayload, CredentialSaveView>(API_PATHS.credentials, payload);
}

/** 清除模型密钥 */
export function clearCredential(provider: string): Promise<void> {
  const payload: ClearCredentialPayload = { provider };
  return post(API_PATHS.credentialsClear, payload);
}

/** 读取可用模型 */
export async function fetchModels(): Promise<ModelsView> {
  const response = await fetch(`.${API_PATHS.models}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取模型列表（HTTP ${response.status}）。`);
  return await response.json() as ModelsView;
}

/** 读取提供方与凭据状态 */
export async function fetchProviders(): Promise<ProvidersView> {
  const response = await fetch(`.${API_PATHS.providers}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取提供方列表（HTTP ${response.status}）。`);
  return await response.json() as ProvidersView;
}

/** 读取本机保存的本人 Bangumi 账号 */
export async function fetchProfile(): Promise<ProfileView> {
  const response = await fetch(`.${API_PATHS.profile}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取本人账号（HTTP ${response.status}）。`);
  return await response.json() as ProfileView;
}

/** 保存本人账号；空串表示清除 */
export function saveProfile(username: string): Promise<ProfileView> {
  const payload: ProfilePayload = { username };
  return post<ProfilePayload, ProfileView>(API_PATHS.profile, payload);
}

/** 读取本机账号的在看与想看 */
export async function fetchMyCollections(): Promise<MyCollectionsView> {
  const response = await fetch(`.${API_PATHS.collections}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取在看与想看（HTTP ${response.status}）。`);
  return await response.json() as MyCollectionsView;
}

/** 读取历史会话列表 */
export async function fetchSessions(): Promise<SessionsView> {
  const response = await fetch(`.${API_PATHS.sessions}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取历史会话（HTTP ${response.status}）。`);
  return await response.json() as SessionsView;
}

/** 读取斜杠命令候选 */
export async function fetchCommands(): Promise<CommandsView> {
  const response = await fetch(`.${API_PATHS.commands}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取命令候选（HTTP ${response.status}）。`);
  return await response.json() as CommandsView;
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
export async function fetchTools(): Promise<ToolCatalogView> {
  const response = await fetch(`.${API_PATHS.tools}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取工具目录（HTTP ${response.status}）。`);
  return await response.json() as ToolCatalogView;
}

/** 读取宿主提示词目录 */
export async function fetchPrompts(): Promise<PromptCatalogView> {
  const response = await fetch(`.${API_PATHS.prompts}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取提示词目录（HTTP ${response.status}）。`);
  return await response.json() as PromptCatalogView;
}

/** 用例清单缓存：同一页面会话内只取一次，面板与弹窗共用 */
let evalCasesCache: EvalCatalogView | null = null;

/** 读取评估用例清单 */
export async function fetchEvalCases(): Promise<EvalCatalogView> {
  if (evalCasesCache !== null) return evalCasesCache;
  const response = await fetch(`.${API_PATHS.evalCases}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取评估用例（HTTP ${response.status}）。`);
  evalCasesCache = await response.json() as EvalCatalogView;
  return evalCasesCache;
}

/** 执行一条评估用例；结果直接返回，不进事件流 */
export function runEvalCase(caseId: string): Promise<EvalRunView> {
  return post<{ caseId: string }, EvalRunView>(API_PATHS.evalRun, { caseId });
}

/** 读当前评估进度：每轮结束多一块，弹窗据此逐轮更新 */
export async function fetchEvalProgress(): Promise<EvalProgressView> {
  const response = await fetch(`.${API_PATHS.evalProgress}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取评估进度（HTTP ${response.status}）。`);
  return await response.json() as EvalProgressView;
}

/** 视觉用例清单缓存 */
let visualCasesCache: VisualCatalogView | null = null;

/** 读取视觉回归用例清单 */
export async function fetchVisualCases(): Promise<VisualCatalogView> {
  if (visualCasesCache !== null) return visualCasesCache;
  const response = await fetch(`.${API_PATHS.visualCases}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取视觉用例（HTTP ${response.status}）。`);
  const view = await response.json() as VisualCatalogView;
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
export async function fetchVisualProgress(session = false): Promise<VisualProgressView> {
  const response = await fetch(`.${API_PATHS.visualProgress}${session ? '?session=1' : ''}`, { headers: { accept: 'application/json', ...headers() } });
  if (!response.ok) throw new Error(`无法读取视觉进度（HTTP ${response.status}）。`);
  return await response.json() as VisualProgressView;
}

/** 把一次执行的截图批准为基线 */
export function approveVisualBaseline(caseId: string, runId: string): Promise<{ ok: boolean; message?: string }> {
  return post<{ caseId: string; runId: string }, { ok: boolean; message?: string }>(API_PATHS.visualApprove, { caseId, runId });
}

/** 打开事件流，返回关闭函数 */
export function openStream(handlers: StreamHandlers): () => void {
  const source = new EventSource(`.${API_PATHS.events}?clientId=${encodeURIComponent(clientId)}`);
  source.onopen = () => handlers.onStatus(true);
  source.onerror = () => handlers.onStatus(false);
  source.onmessage = event => {
    try { handlers.onFrame(JSON.parse(event.data as string) as ServerEvent); }
    catch { /* 忽略坏帧 */ }
  };
  return () => source.close();
}
