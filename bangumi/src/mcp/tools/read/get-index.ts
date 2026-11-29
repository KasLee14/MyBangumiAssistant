/**
 * get_index 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, own } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_index',
  description: "读取目录详情；own=true 包含本人可见完整字段及是否收藏。",
  inputSchema: closed({ index_id: id, own }, ["index_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const call = publicCall(ctx, context, signal);
  const indexId = Number(args.index_id);
  if (args.own === true) {
    const account = await ctx.checkedAccount(signal);
    const result = await ctx.myIndex(indexId, account.id, signal);
    await ctx.assertAccount(account.id, signal); return { ...result, account };
  }
  return canonicalIndex(await call(`/v0/indices/${indexId}`));
};
