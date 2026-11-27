import type { IncomingMessage } from 'node:http';
import { AppError } from '../support/errors.js';
import { booleanValue, objectValue, positiveIntValue, textValue } from './http-input.js';
import type { ServerEvent, ThinkingLevelName } from './protocol.js';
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
 * 命令结果：只有 `/api/session` 需要回一帧状态，其余命令的成功结果是「没有事件」。
 * 显式写 `undefined` 而不是 `void`，调用方才能用同一个类型判断要不要回 `{ ok: true }`。
 */
export type ApiHandler = (context: ApiContext, body: unknown) => Promise<ServerEvent | undefined>;
export type SessionApiHandler = (context: SessionApiContext, body: unknown) => Promise<ServerEvent | undefined>;

/**
 * 不需要会话归属的命令：新建或切换会话本身。
 *
 * 这张表里只有它——这条命令的作用就是选出一个会话，此时还没有 `x-bgm-session`。
 */
export const GLOBAL_API_ROUTES: ReadonlyMap<string, ApiHandler> = new Map<string, ApiHandler>([
  ['/api/session', handleSession],
]);

/**
 * 会话级命令表：只做 `pathname → handler` 的映射，参数校验与业务调用都在 handler 里。
 *
 * 归属会话由 `session` 固定，**不能在 handler 里改用「当前查看的会话」**：请求发出后用户
 * 可能已经切走，同一次请求必须落到发出时的会话上，否则写入与确认会跨会话串台。
 */
export const SESSION_API_ROUTES: ReadonlyMap<string, SessionApiHandler> = new Map<string, SessionApiHandler>([
  ['/api/submit', handleSubmit],
  ['/api/cancel', handleCancel],
  ['/api/confirm', handleConfirm],
  ['/api/login-input', handleLoginInput],
  ['/api/login', handleLogin],
  ['/api/login-cancel', handleLoginCancel],
  ['/api/logout', handleLogout],
  ['/api/model', handleModel],
  ['/api/thinking', handleThinking],
  ['/api/credentials', handleCredentials],
  ['/api/credentials/clear', handleClearCredentials],
  ['/api/proxy', handleProxy],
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
  await session.submit(textValue(payload.input, '输入', 8000));
  return undefined;
}

/** 停止当前轮。 */
async function handleCancel({ session }: SessionApiContext): Promise<ServerEvent | undefined> {
  await session.cancel();
  return undefined;
}

/** 回答一张写入预览的确认卡。 */
async function handleConfirm({ session }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '确认请求');
  session.resolveConfirmation(textValue(payload.id, '预览 ID', 80), booleanValue(payload.accepted, '确认结果'));
  return undefined;
}

/** 回答命令路径上的登录输入请求；`cancelled` 表示用户放弃这次登录。 */
async function handleLoginInput({ session }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '登录凭据');
  const id = positiveIntValue(payload.id, '输入请求 ID');
  if (payload.cancelled === true) session.resolveLogin(id, undefined);
  else session.resolveLogin(id, {
    email: textValue(payload.email, '邮箱', 400),
    password: textValue(payload.password, '密码', 400),
  });
  return undefined;
}

/** 设置弹窗里的显式登录：不经过会话输入，也不产生会话条目。 */
async function handleLogin({ session, sessions }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '登录');
  await session.startLogin(textValue(payload.email, '邮箱', 400), textValue(payload.password, '密码', 400));
  await sessions.refreshLogin();
  return undefined;
}

/** 中止设置弹窗里进行中的登录。 */
async function handleLoginCancel({ session }: SessionApiContext): Promise<ServerEvent | undefined> {
  session.cancelLogin();
  return undefined;
}

/** 设置弹窗里的显式登出：只清本应用保存的会话，不影响 Bangumi 网站上的登录状态。 */
async function handleLogout({ session, sessions }: SessionApiContext): Promise<ServerEvent | undefined> {
  await session.logout();
  await sessions.refreshLogin();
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
async function handleClearCredentials({ session, sessions }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '清除模型密钥');
  await session.clearCredential(textValue(payload.provider, '提供方', 200));
  sessions.notifySettingsChange();
  return undefined;
}

/** 切换网络线路：`manual` 才需要地址，`auto` 会忽略它，`direct` 不用它。 */
async function handleProxy({ session, sessions }: SessionApiContext, body: unknown): Promise<ServerEvent | undefined> {
  const payload = objectValue(body, '网络线路');
  const mode = textValue(payload.mode, '线路模式', 10);
  if (mode !== 'auto' && mode !== 'direct' && mode !== 'manual') throw new AppError('INVALID_INPUT', '线路模式只能是 auto、direct 或 manual。');
  const url = mode === 'manual' ? textValue(payload.url, '代理地址', 300) : undefined;
  await session.setProxy(mode, url);
  sessions.notifySettingsChange();
  return undefined;
}
