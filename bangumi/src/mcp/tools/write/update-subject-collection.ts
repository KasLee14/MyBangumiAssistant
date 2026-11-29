/**
 * update_subject_collection 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, closed, collectionType, counter, id, int, text } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact, type ObjectValue } from '../../contract/value.js';
import { isWatchedUntil, watchedUntilIds } from '../../contract/read/episode-progress.js';
import { checkEpisode } from './lib/write-helpers.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'update_subject_collection',
  description: "修改本账户收藏指定字段，保留其他字段；不会自动把所有章节标为看过。ep_status/vol_status仅支持已收藏书籍；动画和三次元通过章节工具修改并回读派生已看集数，不能额外写ep_status。",
  inputSchema: closed({
      subject_id: id,
      collection_type: collectionType,
      rating: int(0, 10),
      comment: text(2000),
      tags: {
        type: "array",
        maxItems: 40,
        uniqueItems: true,
        items: text(100, 1, { pattern: "^\\S+$" }),
      },
      private: boolean,
      ep_status: {
        ...counter,
        description: "仅已收藏书籍的已读章数；禁止用于动画/三次元已看集数。",
      },
      vol_status: { ...counter, description: "仅已收藏书籍的已读卷数。" },
    }, ["subject_id"]),
});


export const execute: WriteExecute = async (ctx, args, invocation, signal) => {
  const { guard, prepared, submit } = invocation;
  if (prepared) {
    const subjectId = positive(args.subject_id);
    if (prepared.target.id !== subjectId || guard.subjectId !== subjectId) throw new AppError('STALE_PREVIEW', '收藏对象与冻结计划不一致。');
    const after = obj(prepared.after);
    if (['collection_type', 'rating', 'comment', 'tags', 'private'].some(key => Object.hasOwn(args, key))) {
      await submit(`/p1/collections/subjects/${subjectId}`, 'PUT', { type: after.collection_type, rate: after.rating, comment: after.comment, tags: after.tags, private: after.private, progress: false });
    }
    if (Object.hasOwn(args, 'ep_status') || Object.hasOwn(args, 'vol_status')) {
      if (prepared.target.subjectType !== 1 || prepared.before === null) throw new AppError('UNSUPPORTED_PROGRESS', '书籍进度需要开始阶段核实的完整收藏。');
      await submit(`/p1/collections/subjects/${subjectId}`, 'PATCH', compact({ epStatus: args.ep_status, volStatus: args.vol_status }));
    }
    return { subject_id: subjectId };
  }
  const subjectId = Number(args.subject_id);
  if (guard.subjectId !== undefined && guard.subjectId !== subjectId) throw new AppError('STALE_PREVIEW', '作品与宿主授权不一致。');
  const accountId = guard.accountId;
  const baseline = guard.prepared?.collection;
  if (baseline && baseline.subjectId !== subjectId) throw new AppError('STALE_PREVIEW', '快照作品与写入对象不一致。');
  const current = guard.prepared === undefined ? await ctx.myCollection(subjectId, accountId, signal) : baseline === null ? null
    : { type: baseline!.status, rate: baseline!.rate, comment: baseline!.comment, tags: baseline!.tags, private: baseline!.private };
  const fields = ['collection_type', 'rating', 'comment', 'tags', 'private'];
  const changesCollection = fields.some(key => Object.hasOwn(args, key));
  const changesProgress = Object.hasOwn(args, 'ep_status') || Object.hasOwn(args, 'vol_status');
  if (!current && !Object.hasOwn(args, 'collection_type')) throw new AppError('INVALID_INPUT', '未收藏作品必须明确指定收藏状态。');
  if (guard.expectedStatus !== undefined && (current?.type ?? 0) !== guard.expectedStatus) throw new AppError('STALE_PREVIEW', '收藏现状已经变化。');
  if (changesProgress) {
    const subject = current ? obj(current.subject) : obj(await ctx.transport.public(`/v0/subjects/${subjectId}`, {}, signal));
    if ((subject.subjectType ?? subject.type) !== 1) throw new AppError('UNSUPPORTED_PROGRESS', '章数和卷数写入仅支持书籍；动画和三次元请使用章节工具。');
    if (!current) throw new AppError('INVALID_INPUT', '书籍进度更新要求作品已收藏。');
    for (const [key, totalKey] of [['ep_status', 'total_episodes'], ['vol_status', 'volumes']] as const) {
      const total = subject[totalKey] ?? subject[totalKey === 'total_episodes' ? 'totalEpisodes' : 'totalVolumes'];
      if (Object.hasOwn(args, key) && typeof total === 'number' && total > 0 && Number(args[key]) > total) throw new AppError('INVALID_INPUT', '书籍进度超过作品总量。');
    }
  }
  if (changesCollection) {
    if (current && (typeof current.rate !== 'number' || typeof current.comment !== 'string' || !Array.isArray(current.tags) || typeof current.private !== 'boolean')) throw new AppError('INVALID_RESPONSE', '现有收藏字段不完整，不能安全修改。');
    await submit(`/p1/collections/subjects/${subjectId}`, 'PUT', {
      type: args.collection_type ?? current?.type, rate: args.rating ?? current?.rate ?? 0, comment: args.comment ?? current?.comment ?? '', tags: args.tags ?? current?.tags ?? [], private: args.private ?? current?.private ?? false, progress: false,
    });
  }
  if (changesProgress) await submit(`/p1/collections/subjects/${subjectId}`, 'PATCH', compact({ epStatus: args.ep_status, volStatus: args.vol_status }));
  return { submitted: true, subject_id: subjectId };
};
