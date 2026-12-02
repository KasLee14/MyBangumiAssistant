import type { IncomingMessage } from 'node:http';
import { AppError } from '../error/index.js';
import { booleanValue, objectValue, textValue } from './http-input.js';
import type { ServerEvent, ThinkingLevelName } from '@bgm/contract';
import type { WebSession } from './session.js';
import type { WebSessionManager } from './session-manager.js';

/** 命令处理需要的宿主侧依赖；`req` 只用来读请求头。 */
export interface ApiContext {
  sessions: WebSessionManager;
  instanceId: string;
  req: IncomingMessage;
  /** 本标签页身份；会话视图按它归档。 */
  clientId: string;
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
export type SessionApiHandler = (context: SessionApiContext, body: unknown) => Promise<unknown>;

/**
 * 不需要会话归属的命令：新建或切换会话本身，以及评估执行。
 *
 * 评估执行先在这里切出一个干净会话，再交给该会话跑脚本——所以它自己也还没拿到
 * `x-bgm-session`，只能放在全局表。
 */
export const GLOBAL_API_ROUTES: ReadonlyMap<string, ApiHandler> = new Map<string, ApiHandler>([
  ['/api/session', handleSession],
  ['/api/eval/run', handleEvalRun],
]);

/**
 * 会话级命令表：只做 `pathname → handler` 的映射，参数校验与业务调用都在 handler 里。
 *
 * 归属会话由 `session` 固定，**不能在 handler 里改用「当前查看的会话」**：请求发出后用户
 * 可能已经切走，同一次请求必须落到发出时的会话上。
 */
export const SESSION_API_ROUTES: ReadonlyMap<string, SessionApiHandler> = new Map<string, SessionApiHandler>([
  ['/api/submit', handleSubmit],
  ['/api/cancel', handleCancel],
  ['/api/model', handleModel],
  ['/api/thinking', handleThinking],
  ['/api/credentials', handleCredentials],
  ['/api/credentials/clear', handleClearCredentials],
]);

/** 新建或切换会话，并把选中会话的完整快照回给浏览器。 */
async function handleSession({ sessions, instanceId, clientId }: ApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '会话操作');
  const action = textValue(payload.action, '会话操作', 20);
  if (action !== 'new' && action !== 'resume') throw new AppError('INVALID_INPUT', '会话操作只能是 new 或 resume。');
  await sessions.select(clientId, action, {
    ...(payload.sessionId === undefined ? {} : { id: textValue(payload.sessionId, '会话 ID', 80) }),
    ...(payload.path === undefined ? {} : { path: textValue(payload.path, '会话路径', 4096) }),
  });
  const { items, ...state } = sessions.selected(clientId).snapshot();
  return { type: 'state', instanceId, revision: sessions.revision, full: true, items, state };
}

/** 提交一条输入；上限 8000 字防止误贴大段文本。 */
async function handleSubmit({ session }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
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
async function handleModel({ session }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '模型选择');
  await session.setModel(textValue(payload.provider, '提供方', 200), textValue(payload.model, '模型', 200));
  return undefined;
}

/** 切换思考强度；级别由宿主按当前模型的可用列表校验，浏览器提交的字符串不作数。 */
async function handleThinking({ session }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '思考强度');
  session.setThinkingLevel(textValue(payload.level, '思考强度', 20) as ThinkingLevelName);
  return undefined;
}

/** 注入模型密钥：默认只用于本次运行，`persist` 为 true 才写入本机 Pi 凭据存储。 */
async function handleCredentials({ session, sessions }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '模型密钥');
  // 长度上限防止误贴大段文本。
  const persist = payload.persist === undefined ? false : booleanValue(payload.persist, '保存到本机');
  await session.setCredential(textValue(payload.provider, '提供方', 200), textValue(payload.key, 'API Key', 4000), persist);
  sessions.notifySettingsChange();
  return undefined;
}

/** 清除本机保存的模型密钥。 */
async function handleClearCredentials({ session, sessions }: SessionApiContext, body: unknown): Promise<unknown> {
  const payload = objectValue(body, '清除模型密钥');
  await session.clearCredential(textValue(payload.provider, '提供方', 200));
  sessions.notifySettingsChange();
  return undefined;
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
