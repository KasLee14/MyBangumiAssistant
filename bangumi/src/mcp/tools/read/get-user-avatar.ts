/**
 * get_user_avatar 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, enumeration, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_user_avatar',
  description: "取得用户头像地址。",
  inputSchema: closed({
      username,
      avatar_type: enumeration(["large", "medium", "small"], "string", {
        default: "large",
      }),
    }, ["username"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const { account, username, urlUsername } = await resolveUsername(ctx, String(args.username), signal);
  const call = publicCall(ctx, context, signal);
  if (!account) { const response = obj(await call(`/v0/users/${urlUsername}/avatar`, { query: { type: args.avatar_type } })); return { username, avatar_type: args.avatar_type, url: response.Location }; }
  const user = obj(await ctx.transport.account('/p1/me', { expectedAccountId: account.id }, signal));
  if (user.id !== account.id) throw new AppError('ACCOUNT_CHANGED', '头像账户与当前账户不一致。');
  const result = { username, avatar_type: args.avatar_type, url: obj(user.avatar, '头像')[String(args.avatar_type)] ?? null, account };
  await ctx.assertAccount(account.id, signal); return result;
};
