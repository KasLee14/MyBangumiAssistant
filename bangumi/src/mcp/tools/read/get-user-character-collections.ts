/**
 * get_user_character_collections 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, page, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_user_character_collections',
  description: "读取用户角色收藏；本人按完整分页读取并核实账户。",
  inputSchema: closed({ username, ...page }, ["username"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const { account, urlUsername } = await resolveUsername(ctx, String(args.username), signal);
  const call = publicCall(ctx, context, signal);
  const limit = Number(args.limit ?? 30), offset = Number(args.offset ?? 0);
  if (!account) return call(`/v0/users/${urlUsername}/collections/-/characters`, { query: { limit, offset } });
  const all = await ctx.allAccount('/p1/collections/characters', account.id, {}, signal);
  return { data: all.slice(offset, offset + limit).map(item => ({ ...obj(item), collected: true })), total: all.length, limit, offset, account };
};
