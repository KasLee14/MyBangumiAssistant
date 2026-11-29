/**
 * get_user_info 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_user_info',
  description: "获取用户公开资料，- 为本应用当前账户。",
  inputSchema: closed({ username }, ["username"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const { account, urlUsername } = await resolveUsername(ctx, String(args.username), signal);
  const call = publicCall(ctx, context, signal);
  if (!account) return call(`/v0/users/${urlUsername}`);
  const user = obj(await call(`/v0/users/${urlUsername}`), '用户公开资料');
  if (user.id !== account.id || user.username !== account.username) throw new AppError('ACCOUNT_CHANGED', '公开资料与当前登录账户不一致。');
  if (typeof user.nickname !== 'string' || typeof user.sign !== 'string' || !Number.isInteger(user.user_group)) throw new AppError('INVALID_RESPONSE', '用户公开资料字段不完整。');
  const avatar = obj(user.avatar, '用户头像');
  if (['large', 'medium', 'small'].some(key => typeof avatar[key] !== 'string')) throw new AppError('INVALID_RESPONSE', '用户头像字段不完整。');
  const result = compact({ id: user.id, username: user.username, nickname: user.nickname, sign: user.sign, user_group: user.user_group, avatar: { large: avatar.large, medium: avatar.medium, small: avatar.small }, url: typeof user.url === 'string' ? user.url : undefined });
  await ctx.assertAccount(account.id, signal); return result;
};
