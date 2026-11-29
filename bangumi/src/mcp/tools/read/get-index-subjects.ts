/**
 * get_index_subjects 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, own, page, subjectType } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_index_subjects',
  description: "分页读取目录作品；own=true 使用本人会话并返回关系ID、顺序及短评。",
  inputSchema: closed({ index_id: id, subject_type: subjectType, ...page, own }, ["index_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const call = publicCall(ctx, context, signal);
  const indexId = Number(args.index_id);
  const limit = Number(args.limit ?? 30), offset = Number(args.offset ?? 0);
  if (args.own === true) {
    const account = await ctx.checkedAccount(signal);
    const page = ctx.page(await ctx.transport.account(`/p1/indexes/${indexId}/related`, { query: compact({ cat: 0, type: args.subject_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
    await ctx.assertAccount(account.id, signal); return { ...page, data: page.data.map(canonicalRelated), account };
  }
  return call(`/v0/indices/${indexId}/subjects`, { query: compact({ type: args.subject_type, limit, offset }) });
};
