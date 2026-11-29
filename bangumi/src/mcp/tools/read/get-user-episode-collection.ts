/**
 * get_user_episode_collection 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, episodeType, id, int, page } from '../../catalog/schema-kit.js';
import { accountReadTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = accountReadTool({
  name: 'get_user_episode_collection',
  description: "分页读取当前账户指定作品章节及个人状态。",
  inputSchema: closed({
      subject_id: id,
      episode_type: episodeType,
      ...page,
      limit: int(1, 100, { default: 100 }),
    }, ["subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const account = await ctx.checkedAccount(signal);
  const limit = Number(args.limit ?? 30), offset = Number(args.offset ?? 0);
  const subjectId = Number(args.subject_id);
  const all = args.episode_type === 0 ? (await ctx.allPrivateEpisodes(subjectId, account.id, signal)).filter(ep => ep.type === 0) : undefined;
  const page = all ? { data: all.slice(offset, offset + limit), total: all.length, limit, offset }
    : ctx.page(await ctx.transport.account(`/p1/subjects/${subjectId}/episodes`, { query: compact({ type: args.episode_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
  const data = page.data.map(item => canonicalEpisode(item));
  if (data.some(item => item.subject_id !== subjectId || args.episode_type !== undefined && item.type !== args.episode_type) || new Set(data.map(item => item.id)).size !== data.length) throw new AppError('INVALID_RESPONSE', '章节归属、筛选范围或分页记录错误。');
  await ctx.assertAccount(account.id, signal); return { ...page, data, account };
};
