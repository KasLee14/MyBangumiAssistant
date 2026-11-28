import { AppError, SubmissionError, safeError } from '../../support/errors.js';
import { isDeepStrictEqual } from 'node:util';
import { isWatchedUntil, watchedUntilIds } from '../read/episode-progress.js';
import { obj, positive, compact, type ObjectValue } from '../contract/value.js';
import type { McpWriteGuard } from '../contract/write-guard.js';
import type { McpTransport } from '../upstream/transport.js';
import { canonicalRelated } from '../subject/canonical.js';
import { SubmissionTracker } from './submission.js';

/**
 * 逐项写入投递
 *
 * 职责：把一次已授权计划的 14 个固定写操作映射成 HTTP 提交，并记录每个网络阶段的投递事实。
 * 边界：只负责提交与回执；授权、冻结、回读核实与恢复判定都在 write-boundary 与 write-verification，本文件不判断要不要写。
 */

export interface WriteSubmissionDeps {
  readonly transport: McpTransport;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  allAccount(path: string, accountId: number, query?: ObjectValue, signal?: AbortSignal): Promise<unknown[]>;
  myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]>;
  ownedIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  related(indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
}
export interface WriteSubmission {
  write(name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown>;
}
export function createWriteSubmission(deps: WriteSubmissionDeps): WriteSubmission {
  return { write: (name, args, guard, signal) => write(deps, name, args, guard, signal) };

async function write(deps: WriteSubmissionDeps, name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown> {
  const tracker = new SubmissionTracker(name, args, guard.accountId, guard.subjectId);
  try { return tracker.finish(await (guard.batchPreparation ? writePrepared(deps, name, args, guard, tracker, signal) : writeLegacy(deps, name, args, guard, tracker, signal))); }
  catch (error) { const failure = safeError(error); throw new SubmissionError(failure.code, failure.message, tracker.failed()); }
}

async function writePrepared(deps: WriteSubmissionDeps, name: string, args: ObjectValue, guard: McpWriteGuard, tracker: SubmissionTracker, signal?: AbortSignal): Promise<unknown> {
  const prepared = guard.batchPreparation!; const target = prepared.target;
  const submit = (path: string, method: string, body?: unknown) => tracker.submit(path, method, () => deps.transport.account(path,
    { method, ...(body === undefined ? {} : { body }), expectedAccountId: guard.accountId }, signal));
  if (name === 'update_subject_collection') {
    const id = positive(args.subject_id); if (target.id !== id || guard.subjectId !== id) throw new AppError('STALE_PREVIEW', '收藏对象与冻结计划不一致。');
    const after = obj(prepared.after);
    if (['collection_type', 'rating', 'comment', 'tags', 'private'].some(key => Object.hasOwn(args, key))) {
      await submit(`/p1/collections/subjects/${id}`, 'PUT', { type: after.collection_type, rate: after.rating, comment: after.comment, tags: after.tags, private: after.private, progress: false });
    }
    if (Object.hasOwn(args, 'ep_status') || Object.hasOwn(args, 'vol_status')) {
      if (target.subjectType !== 1 || prepared.before === null) throw new AppError('UNSUPPORTED_PROGRESS', '书籍进度需要开始阶段核实的完整收藏。');
      await submit(`/p1/collections/subjects/${id}`, 'PATCH', compact({ epStatus: args.ep_status, volStatus: args.vol_status }));
    }
    return { subject_id: id };
  }
  if (name === 'update_single_episode_collection' || name === 'update_episode_collection') {
    const parent = positive(guard.subjectId); if (target.subjectId !== parent) throw new AppError('STALE_PREVIEW', '章节所属作品与冻结计划不一致。');
    const ids = name === 'update_single_episode_collection' ? [positive(args.episode_id)] : args.episode_ids as number[];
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
  for (const entity of ['character', 'person']) if (name === `collect_${entity}` || name === `uncollect_${entity}`) {
    const id = positive(args[`${entity}_id`]); if (target.id !== id || target.kind !== entity) throw new AppError('STALE_PREVIEW', '收藏实体与冻结计划不一致。');
    await submit(`/p1/collections/${entity === 'person' ? 'persons' : 'characters'}/${id}`, name.startsWith('uncollect_') ? 'DELETE' : 'PUT'); return { id };
  }
  if (name === 'create_index') { const value = obj(await submit('/p1/indexes', 'POST', { title: args.title, desc: args.description, private: args.private })); return { id: positive(value.id) }; }
  const indexId = positive(args.index_id); if ((target.kind === 'indexSubject' ? target.indexId : target.id) !== indexId) throw new AppError('STALE_PREVIEW', '目录与冻结计划不一致。');
  if (name === 'collect_index' || name === 'uncollect_index') { await submit(`/p1/collections/indexes/${indexId}`, name === 'collect_index' ? 'PUT' : 'DELETE'); return { id: indexId }; }
  if (name === 'update_index') { await submit(`/p1/indexes/${indexId}`, 'PATCH', compact({ title: args.title, desc: args.description, private: args.private })); return { id: indexId }; }
  const sid = positive(args.subject_id); if (target.subjectId !== sid) throw new AppError('STALE_PREVIEW', '目录作品与冻结计划不一致。');
  if (name === 'add_subject_to_index') { const value = obj(await submit(`/p1/indexes/${indexId}/related`, 'PUT', { cat: 0, sid, comment: args.comment, order: args.order })); return { id: positive(value.id) }; }
  const relationId = positive(prepared.relationId); tracker.related(relationId);
  if (name === 'update_index_subject') { const after = obj(prepared.after); await submit(`/p1/indexes/${indexId}/related/${relationId}`, 'PATCH', { comment: after.comment, order: after.order }); }
  else if (name === 'remove_subject_from_index') await submit(`/p1/indexes/${indexId}/related/${relationId}`, 'DELETE');
  else throw new AppError('UNKNOWN_TOOL', '没有固定批次提交映射。');
  return { id: relationId };
}

async function writeLegacy(deps: WriteSubmissionDeps, name: string, args: ObjectValue, guard: McpWriteGuard, tracker: SubmissionTracker, signal?: AbortSignal): Promise<unknown> {
  const accountId = guard.accountId;
  const submit = async (path: string, method: string, body?: unknown): Promise<unknown> => {
    if (guard.prepared === undefined) await deps.assertAccount(accountId, signal); signal?.throwIfAborted();
    return tracker.submit(path, method, () => deps.transport.account(path, body === undefined ? { method, expectedAccountId: accountId } : { method, body, expectedAccountId: accountId }, signal));
  };
  if (name === 'update_subject_collection') {
    const subjectId = Number(args.subject_id);
    if (guard.subjectId !== undefined && guard.subjectId !== subjectId) throw new AppError('STALE_PREVIEW', '作品与宿主授权不一致。');
    const baseline = guard.prepared?.collection;
    if (baseline && baseline.subjectId !== subjectId) throw new AppError('STALE_PREVIEW', '快照作品与写入对象不一致。');
    const current = guard.prepared === undefined ? await deps.myCollection(subjectId, accountId, signal) : baseline === null ? null
      : { type: baseline!.status, rate: baseline!.rate, comment: baseline!.comment, tags: baseline!.tags, private: baseline!.private };
    const fields = ['collection_type', 'rating', 'comment', 'tags', 'private'];
    const changesCollection = fields.some(key => Object.hasOwn(args, key));
    const changesProgress = Object.hasOwn(args, 'ep_status') || Object.hasOwn(args, 'vol_status');
    if (!current && !Object.hasOwn(args, 'collection_type')) throw new AppError('INVALID_INPUT', '未收藏作品必须明确指定收藏状态。');
    if (guard.expectedStatus !== undefined && (current?.type ?? 0) !== guard.expectedStatus) throw new AppError('STALE_PREVIEW', '收藏现状已经变化。');
    if (changesProgress) {
      const subject = current ? obj(current.subject) : obj(await deps.transport.public(`/v0/subjects/${subjectId}`, {}, signal));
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
  }
  if (name === 'update_single_episode_collection' || name === 'update_episode_collection') {
    const ids = name === 'update_single_episode_collection' ? [Number(args.episode_id)] : args.episode_ids as number[];
    if (isWatchedUntil(name, args)) {
      const baseline = guard.prepared;
      if (!baseline || !['anime', 'real'].includes(baseline.type) || !baseline.collection || baseline.collection.subjectId !== guard.subjectId || !baseline.episodes) {
        throw new AppError('STALE_PREVIEW', '看到此集要求宿主核实完整作品和章节范围。');
      }
      const scope = watchedUntilIds(baseline.episodes, ids[0]!);
      tracker.episodeScope(scope);
      const current = await deps.allPrivateEpisodes(guard.subjectId!, accountId, signal);
      const snapshots = current.map(ep => ({ id: Number(ep.id), type: Number(ep.type), status: Number(obj(ep.collection).type), sort: typeof ep.sort === 'number' ? ep.sort : null }));
      const ordered = <T extends { id: number }>(rows: T[]) => [...rows].sort((a, b) => a.id - b.id);
      if (!isDeepStrictEqual(ordered(snapshots), ordered(baseline.episodes)) || !isDeepStrictEqual(watchedUntilIds(snapshots, ids[0]!), scope)) {
        throw new AppError('STALE_PREVIEW', '看到此集的章节范围或现状改变，未提交旧计划。');
      }
      await deps.assertAccount(accountId, signal);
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
      const episode = await deps.privateEpisode(id, accountId, signal); checkEpisode(episode, guard, args.subject_id === undefined ? undefined : Number(args.subject_id));
      tracker.parent(id, Number(episode.subject_id));
      const subject = obj(await deps.transport.public(`/v0/subjects/${episode.subject_id}`, {}, signal));
      if (![2, 6].includes(Number(subject.type))) throw new AppError('UNSUPPORTED_PROGRESS', '单章节状态只支持动画和三次元。');
      episodes.push(episode);
    }
    for (const episode of episodes) {
      const latest = await deps.privateEpisode(Number(episode.id), accountId, signal);
      if (obj(latest.collection).type !== obj(episode.collection).type || latest.subject_id !== episode.subject_id) throw new AppError('STALE_PREVIEW', '章节现状在执行前变化。');
      await submit(`/p1/collections/episodes/${episode.id}`, 'PATCH', { type: args.collection_type, batch: false });
    }
    return { submitted: true, episode_ids: ids };
  }
  for (const entity of ['character', 'person'] as const) {
    const plural = entity === 'person' ? 'persons' : 'characters';
    if (name === `collect_${entity}` || name === `uncollect_${entity}`) { await submit(`/p1/collections/${plural}/${args[`${entity}_id`]}`, name.startsWith('uncollect_') ? 'DELETE' : 'PUT'); return { submitted: true, id: args[`${entity}_id`] }; }
  }
  if (name === 'create_index') {
    const response = obj(await submit('/p1/indexes', 'POST', compact({ title: args.title, desc: args.description, private: args.private })));
    return { submitted: true, id: positive(response.id) };
  }
  const indexId = Number(args.index_id);
  if (name === 'collect_index' || name === 'uncollect_index') { await submit(`/p1/collections/indexes/${indexId}`, name === 'collect_index' ? 'PUT' : 'DELETE'); return { submitted: true, id: indexId }; }
  await deps.ownedIndex(indexId, accountId, signal);
  if (name === 'update_index') { await submit(`/p1/indexes/${indexId}`, 'PATCH', compact({ title: args.title, desc: args.description, private: args.private })); return { submitted: true, id: indexId }; }
  const subjectId = Number(args.subject_id);
  if (name === 'add_subject_to_index') {
    const related = await deps.allAccount(`/p1/indexes/${indexId}/related`, accountId, { cat: 0 }, signal);
    if (related.map(canonicalRelated).some(item => item.subject_id === subjectId)) throw new AppError('STALE_PREVIEW', '作品已在目录中，不重复加入。');
    const result = obj(await submit(`/p1/indexes/${indexId}/related`, 'PUT', compact({ cat: 0, sid: subjectId, comment: args.comment, order: args.order })));
    return { submitted: true, id: positive(result.id), index_id: indexId, subject_id: subjectId };
  }
  if (name === 'update_index_subject' || name === 'remove_subject_from_index') {
    const related = await deps.related(indexId, subjectId, accountId, signal); const relatedId = positive(related.id);
    tracker.related(relatedId);
    if (name === 'update_index_subject') {
      if (typeof related.comment !== 'string' || !Number.isSafeInteger(related.order)) throw new AppError('INVALID_RESPONSE', '目录条目字段不完整，不能安全修改。');
      await submit(`/p1/indexes/${indexId}/related/${relatedId}`, 'PATCH', { comment: args.comment ?? related.comment, order: args.order ?? related.order });
    } else await submit(`/p1/indexes/${indexId}/related/${relatedId}`, 'DELETE');
    return { submitted: true, id: relatedId, index_id: indexId, subject_id: subjectId };
  }
  throw new AppError('UNKNOWN_TOOL', '未登记的写入映射。');
}

function checkEpisode(episode: ObjectValue, guard: McpWriteGuard, subjectId?: number): void {
  const target = subjectId ?? guard.subjectId;
  if (!target || episode.subject_id !== target || guard.subjectId !== undefined && guard.subjectId !== target) throw new AppError('STALE_PREVIEW', '章节所属作品与宿主授权不一致。');
  if (guard.expectedStatus !== undefined && obj(episode.collection).type !== guard.expectedStatus) throw new AppError('STALE_PREVIEW', '章节现状已变化，需重新预览。');
}
}
