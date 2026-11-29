/**
 * get_user_subject_collection 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_user_subject_collection',
  description: "查询用户指定作品收藏；本人读取单条p1快照，明确未收藏返回 null，缺个人字段拒绝推断。",
  inputSchema: closed({ username, subject_id: id }, ["username", "subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const { account, urlUsername } = await resolveUsername(ctx, String(args.username), signal);
  const call = publicCall(ctx, context, signal);
  if (account) { const result = await ctx.myCollection(Number(args.subject_id), account.id, signal); await ctx.assertAccount(account.id, signal); return { _record: result, account }; }
  try { return await call(`/v0/users/${urlUsername}/collections/${Number(args.subject_id)}`); }
  catch (error) { if (error instanceof AppError && error.code === 'BGM_HTTP_404') return null; throw error; }
};
