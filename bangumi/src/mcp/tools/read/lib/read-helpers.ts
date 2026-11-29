/**
 * 只读工具入口实现
 *
 * 职责：read 域 13 个工具的入口逻辑；共享状态机与分页契约仍在域模块。
 * 边界：只做入口与专属整形，不持有缓存或候选状态。
 */

import { AppError } from '../../../../support/errors.js';
import { obj, compact } from '../../../contract/value.js';
import type { ObjectValue } from '../../../contract/value.js';
import type { AccessContext } from '../../../contract/access-context.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../../subject/lib/canonical.js';
import type { ToolContext } from '../../tool-kit.js';

/** 以当前读取轮次发起公共读取。 */
export const publicCall = (ctx: ToolContext, context: AccessContext, signal?: AbortSignal) =>
  (path: string, options: { method?: string; query?: ObjectValue; body?: unknown } = {}) => ctx.readResource(path, options, context, signal);

/** 以当前账户发起读取。 */
export const accountCall = (ctx: ToolContext, context: AccessContext, accountId: number, signal?: AbortSignal) =>
  (path: string, options: { method?: string; query?: ObjectValue; body?: unknown } = {}) =>
    ctx.transport.account(path, { ...options, expectedAccountId: accountId }, signal);

/** 用户名解析：绑定时用账户名，匿名时保留原样并编码。 */
export async function resolveUsername(ctx: ToolContext, username: string, signal?: AbortSignal) {
  const account = await ctx.selfUser(username, signal);
  const resolved = account ? account.username : username;
  return { account, username: resolved, urlUsername: encodeURIComponent(resolved) };
}
