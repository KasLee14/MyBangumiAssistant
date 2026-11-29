/**
 * get_single_episode_collection 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from '../../catalog/schema-kit.js';
import { accountReadTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = accountReadTool({
  name: 'get_single_episode_collection',
  description: "读取当前账户单章节状态；未收藏为 0，保留所属作品ID。",
  inputSchema: closed({ episode_id: id }, ["episode_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const account = await ctx.checkedAccount(signal);
  const result = await ctx.privateEpisode(Number(args.episode_id), account.id, signal);
  await ctx.assertAccount(account.id, signal);
  return { ...result, account };
};
