/**
 * update_single_episode_collection 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, episodeCollection, id } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact, type ObjectValue } from '../../contract/value.js';
import { isWatchedUntil, watchedUntilIds } from '../../contract/read/episode-progress.js';
import { checkEpisode } from './lib/write-helpers.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'update_single_episode_collection',
  description: "batch省略或false只修改目标集状态；batch=true为官方“看到此集”，一次请求补齐同作品sort不大于目标的所有正篇为看过，禁止同时传collection_type。不回退后续已看状态；宿主核实完整范围、预览及独立回读。",
  inputSchema: {
    type: "object",
    oneOf: [
      {
        type: "object",
        properties: {
          episode_id: id,
          collection_type: episodeCollection,
          batch: { type: "boolean", const: false },
        },
        required: ["episode_id"],
        additionalProperties: false,
      },
      {
        type: "object",
        properties: {
          episode_id: id,
          batch: {
            type: "boolean",
            const: true,
            description: "官方看到此集；自动补齐前序正篇。",
          },
        },
        required: ["episode_id", "batch"],
        additionalProperties: false,
      },
    ],
  },
});


export const execute: WriteExecute = async (ctx, args, invocation, signal) => {
  const { guard, tracker, prepared, submit } = invocation;
  const name = 'update_single_episode_collection';
  if (prepared) {
    const parent = positive(guard.subjectId);
    if (prepared.target.subjectId !== parent) throw new AppError('STALE_PREVIEW', '章节所属作品与冻结计划不一致。');
    const ids = [positive(args.episode_id)];
    for (const id of ids) {
      if (!guard.prepared?.episodes?.some(ep => ep.id === id)) throw new AppError('STALE_PREVIEW', '章节不在开始阶段核实的范围内。');
      tracker.parent(id, parent);
    }
    if (isWatchedUntil(name, args)) {
      const scope = watchedUntilIds(guard.prepared!.episodes!, ids[0]!); tracker.episodeScope(scope);
      await submit(`/p1/collections/episodes/${ids[0]}`, 'PATCH', { batch: true });
    } else for (const id of ids) await submit(`/p1/collections/episodes/${id}`, 'PATCH', { type: args.collection_type, batch: false });
    return { episode_ids: ids };
  }
  const ids = [Number(args.episode_id)];
  if (isWatchedUntil(name, args)) {
    const baseline = guard.prepared;
    if (!baseline || !['anime', 'real'].includes(baseline.type) || !baseline.collection || baseline.collection.subjectId !== guard.subjectId || !baseline.episodes) {
      throw new AppError('STALE_PREVIEW', '看到此集要求宿主核实完整作品和章节范围。');
    }
    const scope = watchedUntilIds(baseline.episodes, ids[0]!);
    tracker.episodeScope(scope);
    const current = await ctx.allPrivateEpisodes(guard.subjectId!, guard.accountId, signal);
    const snapshots = current.map(ep => ({ id: Number(ep.id), type: Number(ep.type), status: Number(obj(ep.collection).type), sort: typeof ep.sort === 'number' ? ep.sort : null }));
    const ordered = <T extends { id: number }>(rows: T[]) => [...rows].sort((a, b) => a.id - b.id);
    if (!isDeepStrictEqual(ordered(snapshots), ordered(baseline.episodes)) || !isDeepStrictEqual(watchedUntilIds(snapshots, ids[0]!), scope)) {
      throw new AppError('STALE_PREVIEW', '看到此集的章节范围或现状改变，未提交旧计划。');
    }
    await ctx.assertAccount(guard.accountId, signal);
    await submit(`/p1/collections/episodes/${ids[0]}`, 'PATCH', { batch: true });
    return { submitted: true, episode_ids: scope };
  }
  if (guard.prepared) {
    const baseline = guard.prepared;
    if (!['anime', 'real'].includes(baseline.type) || !baseline.collection || baseline.collection.subjectId !== guard.subjectId
      || args.subject_id !== undefined && args.subject_id !== guard.subjectId) throw new AppError('STALE_PREVIEW', '章节快照所属作品不一致。');
    for (const id of ids) {
      const episode = baseline.episodes?.find(ep => ep.id === id);
      if (!episode || guard.expectedStatus !== undefined && episode.status !== guard.expectedStatus) throw new AppError('STALE_PREVIEW', '章节不在已核对计划中。');
      tracker.parent(id, guard.subjectId!);
    }
    for (const id of ids) await submit(`/p1/collections/episodes/${id}`, 'PATCH', { type: args.collection_type, batch: false });
    return { submitted: true, episode_ids: ids };
  }
  const episodes: ObjectValue[] = [];
  for (const id of ids) {
    const episode = await ctx.privateEpisode(id, guard.accountId, signal); checkEpisode(episode, guard, args.subject_id === undefined ? undefined : Number(args.subject_id));
    tracker.parent(id, Number(episode.subject_id));
    const subject = obj(await ctx.transport.public(`/v0/subjects/${episode.subject_id}`, {}, signal));
    if (![2, 6].includes(Number(subject.type))) throw new AppError('UNSUPPORTED_PROGRESS', '单章节状态只支持动画和三次元。');
    episodes.push(episode);
  }
  for (const episode of episodes) {
    const latest = await ctx.privateEpisode(Number(episode.id), guard.accountId, signal);
    if (obj(latest.collection).type !== obj(episode.collection).type || latest.subject_id !== episode.subject_id) throw new AppError('STALE_PREVIEW', '章节现状在执行前变化。');
    await submit(`/p1/collections/episodes/${episode.id}`, 'PATCH', { type: args.collection_type, batch: false });
  }
  return { submitted: true, episode_ids: ids };
};
