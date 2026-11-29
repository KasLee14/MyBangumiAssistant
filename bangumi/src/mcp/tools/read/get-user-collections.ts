/**
 * get_user_collections 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, collectionType, page, subjectType, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_user_collections',
  description: "分页读取用户作品收藏；本人支持私密记录，其他账户仅公开记录。明确看过传collection_type=2；开播日期范围或完整整理优先query_user_collections，不能把收藏更新时间当开播日期。",
  inputSchema: closed({
      username,
      subject_type: subjectType,
      collection_type: collectionType,
      ...page,
    }, ["username"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const { account, urlUsername } = await resolveUsername(ctx, String(args.username), signal);
  const call = publicCall(ctx, context, signal);
  const limit = Number(args.limit ?? 30), offset = Number(args.offset ?? 0);
  if (!account) {
    const raw = obj(await call(`/v0/users/${urlUsername}/collections`, { query: compact({ subject_type: args.subject_type, type: args.collection_type, limit, offset }) }));
    if (!Array.isArray(raw.data)) throw new AppError('INVALID_RESPONSE', '公开收藏分页缺少数组。');
    for (const value of raw.data) {
      const row = obj(value); const interest = row.interest === undefined ? {} : obj(row.interest);
      if (row.private !== undefined && row.private !== false || interest.private !== undefined && interest.private !== false) throw new AppError('PRIVATE_SCOPE', '公开收藏响应出现私密或非法可见性字段。');
    }
    return context.account ? { ...raw, data: raw.data.map(value => {
      const item = obj(value); const interest = obj(item.interest, '公开收藏');
      if (item.private !== undefined && item.private !== false || interest.private !== undefined && interest.private !== false) throw new AppError('PRIVATE_SCOPE', '公开用户收藏响应出现私密或非法可见性字段。');
      return { ...canonicalCollection(value), private: false };
    }) } : raw;
  }
  const page = ctx.page(await ctx.transport.account('/p1/collections/subjects', { query: compact({ subjectType: args.subject_type, type: args.collection_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
  const data = page.data.map(canonicalCollection);
  if (new Set(data.map(item => item.subject_id)).size !== data.length || data.some(item => args.subject_type !== undefined && obj(item.subject).subjectType !== args.subject_type || args.collection_type !== undefined && item.type !== args.collection_type)) throw new AppError('INVALID_RESPONSE', '收藏分页重复或筛选范围错误。');
  await ctx.assertAccount(account.id, signal); return { ...page, data, account };
};
