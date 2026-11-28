import { AppError, diagnosedError } from '../../support/errors.js';
import { createErrorDiagnostic } from '../../support/error-diagnostic.js';
import { findToolDefinition, validateToolArguments } from '../catalog/catalog.js';
import type { McpRequestOptions, McpTransport } from '../upstream/transport.js';
import { preparedBaseline } from '../contract/prepared.js';
import { browseSourceWindow } from '../subject/subject-output.js';
import { isDeepStrictEqual } from 'node:util';
import type { AccessContext } from '../contract/access-context.js';
import { batchPreparation } from '../contract/batch-context.js';
import { PersonCandidates } from '../candidate/person-candidates.js';
import { requireBrowseCoverage, searchFilter } from '../catalog/search-capabilities.js';
import { planRead } from './read-routing.js';
import type { CandidateBinding } from '../candidate/candidate-store.js';
import { CandidateQuery } from '../candidate/candidate-query.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { CandidateStore } from '../candidate/candidate-store.js';
import { CandidateReaders } from '../candidate/candidate-readers.js';
import { RelationQuery } from '../relation/relation-query.js';
import type { CandidateLineageResponse } from '../relation/relation-contract.js';
import { candidatePresentationSet } from '../candidate/candidate-presentation.js';
import { prepareCandidateOutput } from '../candidate/candidate-output.js';
import { effectiveCandidateOutputArgs } from '../candidate/candidate-output-contract.js';
import type { CandidateOutputArgs } from '../candidate/candidate-output-contract.js';
import type { McpWriteGuard } from '../contract/write-guard.js';
import { obj, compact } from '../contract/value.js';
import type { ObjectValue } from '../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated, canonicalSubject } from '../subject/canonical.js';

/**
 * 只读工具分派
 *
 * 职责：把 55 个只读工具名映射到固定上游路径、分页语义与响应校验；候选、关系、社区工具委托给各自子域。
 * 边界：只做「工具名 → 一次读取」的路由与形状校验；身份、NSFW、缓存与写授权都在外层（scope / operation / 写入边界）。
 */

export interface ReadDispatchDeps {
  allAccount(path: string, accountId: number, query?: ObjectValue, signal?: AbortSignal): Promise<unknown[]>;
  allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]>;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  candidateBinding(context: AccessContext, ref?: string): CandidateBinding;
  candidateOwner(): string;
  candidateReads(context: AccessContext, binding: CandidateBinding, username?: string): CandidateReaders;
  readonly candidates: CandidateStore;
  checkedAccount(signal?: AbortSignal): Promise<{ id: number; username: string }>;
  expandCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  hasNsfw(value: unknown): boolean;
  myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myEntityCollection(entity: 'characters' | 'persons', entityId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  nsfw(context: AccessContext, signal?: AbortSignal, fresh?: boolean): Promise<void>;
  page(value: unknown, limit: number, offset: number): ObjectValue & { data: unknown[]; total: number };
  readonly personCandidates: PersonCandidates;
  personCharacterPage(args: ObjectValue, context: AccessContext, signal?: AbortSignal, candidateMode?: boolean): Promise<unknown>;
  privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  queryCollectionCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  queryCollections(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  readResource(path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  refineCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  readonly relationCapture: AsyncLocalStorage<{ raw?: unknown[]; allowAccount: boolean }>;
  relationPage(value: unknown, limit: number, offset: number): ObjectValue;
  readonly relations: RelationQuery;
  searchPage(name: 'search_subjects' | 'search_characters' | 'search_persons', args: ObjectValue, body: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  selfUser(username: string, signal?: AbortSignal): Promise<{ id: number; username: string } | null>;
  readonly transport: McpTransport;
  write(name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown>;
}
export interface ReadDispatch {
  dispatch(name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown>;
}
export function createReadDispatch(deps: ReadDispatchDeps): ReadDispatch {
  return { dispatch: (name, argumentsValue, context, signal, guard) => dispatch(deps, name, argumentsValue, context, signal, guard) };

async function dispatch(deps: ReadDispatchDeps, name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown> {
  const args = validateToolArguments(name, argumentsValue); const definition = findToolDefinition(name);
  signal?.throwIfAborted();
  if (definition.effect === 'write') {
    if (!guard || typeof guard.accountId !== 'number' || !Number.isSafeInteger(guard.accountId) || guard.accountId < 1) throw new AppError('AUTHORIZATION_REQUIRED', '写入需要宿主绑定账户及具体操作的授权。');
    if (guard.batchPreparation) {
      const snapshot = batchPreparation(guard.batchPreparation);
      if (snapshot.tool !== name || !isDeepStrictEqual(snapshot.args, args)) throw new AppError('STALE_PREVIEW', '批次提交与冻结工具及参数不一致。');
      guard = { ...guard, batchPreparation: snapshot };
    }
    else if (guard.prepared === undefined) await deps.assertAccount(guard.accountId, signal);
    else guard = { ...guard, prepared: preparedBaseline(guard.prepared) };
    return deps.write(name, args, guard, signal);
  }
  const id = (key: string): number => Number(args[key]); const limit = Number(args.limit ?? 30); const offset = Number(args.offset ?? 0);
  const publicCall = (path: string, options: { method?: string; query?: ObjectValue; body?: unknown } = {}): Promise<unknown> => deps.readResource(path, options, context, signal);
  if (name === 'get_person_characters') return args.result_mode === 'candidates'
    ? deps.personCandidates.execute(args, deps.candidateBinding(context, typeof args.merge_ref === 'string' ? args.merge_ref : undefined), context, signal)
    : deps.personCharacterPage(args, context, signal);
  if (name === 'refine_subject_candidates') return deps.refineCandidates(args, context, signal);
  if (name === 'expand_subject_relations') return deps.expandCandidates(args, context, signal);
  if (name === 'continue_subject_query') {
    const binding = deps.candidateBinding(context, String(args.candidate_ref));
    const display = {
      ...(args.response_view === undefined ? {} : { response_view: args.response_view as 'page' | 'reference' }),
      ...(args.limit === undefined ? {} : { limit: Number(args.limit) })
    };
    const plan = String(args.cursor).startsWith('rc_')
      ? deps.relations.continuation(String(args.candidate_ref), String(args.cursor), binding, display)
      : deps.candidates.continuation(String(args.candidate_ref), String(args.cursor), binding, display);
    const originalRoute = planRead(plan.tool, plan.request);
    if (originalRoute.requiresIdentity && !context.account) throw new AppError('BGM_AUTH_REQUIRED', '原阶段的本人范围需要匹配账户，不能匿名继续。');
    if (originalRoute.requiresNsfw) await deps.nsfw(context, signal, true);
    const result = await dispatch(deps, plan.tool, plan.request, context, signal);
    return { schemaVersion: 1, kind: 'candidate_continuation', ...plan, result: { ...obj(result), accessContext: context }, scope: { ...args } };
  }
  if (name === 'prepare_candidate_output') {
    const binding = deps.candidateBinding(context, String(args.candidate_ref));
    const set = deps.candidates.get(String(args.candidate_ref), binding);
    if (set.requiresNsfw || set.rows.some(row => row.requiresNsfw || row.facts.nsfw === true)) {
      await deps.nsfw(context, signal, true);
      if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '展示快照的NSFW权限已改变。');
    }
    if (set.refRole === 'working' && set.resultRef && set.qualification?.complete === true && set.qualification.remainingCount === 0 && !set.continuation) {
      throw diagnosedError(new AppError('CANDIDATE_STAGE_INCOMPLETE', '准备展示需要本层已通过结果引用；请使用对应resultRef。'), createErrorDiagnostic({
        code: 'CANDIDATE_STAGE_INCOMPLETE', origin: 'domain', stage: 'input', operation: name, reason: 'candidate_result_reference_required',
        issues: [{ path: '/candidate_ref', rule: 'result_reference', message: '请使用本层已通过结果引用。', expected: set.resultRef }],
        evidence: { subjectCount: set.rows.length },
      }));
    }
    const effective = effectiveCandidateOutputArgs(args as unknown as CandidateOutputArgs);
    const checked = candidatePresentationSet(deps.candidates, String(args.candidate_ref), binding, context, effective.completion_scope);
    const lineage = (ref: string, ids: number[], owner: CandidateBinding) => {
      const data: CandidateLineageResponse['data'] = [];
      for (let index = 0; index < ids.length; index += 100) data.push(...deps.relations.readLineage({
        candidate_ref: ref, subject_ids: ids.slice(index, index + 100), limit: 100,
      }, owner, context).data);
      return data;
    };
    if (effective.format === 'subject_cards' && effective.card_fields.includes('image')) {
      for (const row of checked.rows) if (!row.facts.image) {
        const patch = await deps.candidateReads(context, binding).load(row, ['image'], [], signal);
        deps.candidates.cacheResourceFacts(binding, { id: row.id, ...patch });
      }
    }
    return prepareCandidateOutput(deps.candidates, args as unknown as CandidateOutputArgs, binding, context, lineage);
  }
  if (name === 'get_candidate_lineage') {
    const binding = deps.candidateBinding(context, String(args.candidate_ref));
    if (deps.candidates.peekBinding(String(args.candidate_ref), binding.turnId).requiresNsfw) {
      await deps.nsfw(context, signal, true);
      if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '回溯快照的NSFW权限已改变。');
    }
    return deps.relations.readLineage(args, binding, context);
  }
  if (name === 'get_candidate_coverage') {
    const stored = deps.candidates.peekCoverageBinding(String(args.coverage_ref), deps.candidateOwner());
    if (stored.requiresNsfw) {
      await deps.nsfw(context, signal, true);
      if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '覆盖快照的NSFW权限已改变。');
    }
    return new CandidateQuery(deps.candidates, { loadFacts: async () => ({ facts: {} }) }).readCoverage(args, { ...stored.binding, accountId: context.account?.id ?? null }, context);
  }
  if (name === 'query_user_collections') return args.result_mode === 'candidates'
    ? deps.queryCollectionCandidates(args, context, signal) : deps.queryCollections(args, context, signal);
  if (name === 'get_daily_broadcast') {
    const calendar = await publicCall('/calendar');
    if (!Array.isArray(calendar)) throw new AppError('INVALID_RESPONSE', '放送日历必须按星期组织。');
    const data = calendar.map(raw => { const day = obj(raw); const page = deps.relationPage(day.items, limit, offset); return { ...day, items: page.data, total: page.total, limit, offset, nextOffset: page.nextOffset, complete: page.complete }; });
    return { data, limit, offset, complete: data.every(day => day.complete), kind: 'weekly_schedule' };
  }
  if (name === 'get_current_user') { if (!context.account) throw new AppError('BGM_AUTH_REQUIRED', '请先登录后核实当前账户与NSFW权限。'); return context.account; }
  if (name === 'search_subjects' || name === 'search_characters' || name === 'search_persons') {
    const entity = name.slice('search_'.length); const filter = entity === 'subjects' ? searchFilter(args)
      : entity === 'characters' ? compact({ nsfw: args.nsfw_filter }) : compact({ career: args.career_filter });
    const body = compact({ keyword: args.keyword, sort: args.sort, filter });
    return deps.searchPage(name, args, body, context, signal);
  }
  if (name === 'browse_subjects') {
    requireBrowseCoverage(args.nsfw, context, !context.account || args.platform !== undefined);
    return browseSourceWindow(await publicCall('/v0/subjects', { query: compact({ type: args.subject_type, cat: args.cat, series: args.series, platform: args.platform, sort: args.sort, year: args.year, month: args.month, limit, offset }) }), args);
  }
  if (name === 'get_subject_details') {
    const value = canonicalSubject(await publicCall(`/v0/subjects/${id('subject_id')}`));
    return value;
  }
  if (name === 'get_episode_details') return publicCall(`/v0/episodes/${id('episode_id')}`);
  if (name === 'get_episodes') return publicCall('/v0/episodes', { query: compact({ subject_id: args.subject_id, type: args.episode_type, limit, offset }) });
  if (name === 'get_subject_relations') {
    const raw = await publicCall(`/v0/subjects/${id('subject_id')}/subjects`);
    const capture = deps.relationCapture.getStore();
    if (capture && Array.isArray(raw)) capture.raw = raw;
    const page = deps.relationPage(raw, limit, offset);
    // 展开用完整父来源固定可见范围；不能等后页才发现R18并改变已冻结总数。
    return capture && deps.hasNsfw(raw) ? { ...page, nsfw: true } : page;
  }
  for (const entity of ['subject', 'character', 'person'] as const) {
    const plural = entity === 'person' ? 'persons' : `${entity}s`; const target = id(`${entity}_id`);
    if (name === `get_${entity}_details`) return publicCall(`/v0/${plural}/${target}`);
    if (name === `get_${entity}_image`) { const response = obj(await publicCall(`/v0/${plural}/${target}/image`, { query: { type: args.image_type } })); return { id: target, image_type: args.image_type, url: response.Location }; }
    for (const suffix of ['persons', 'characters', 'subjects']) if (name === `get_${entity}_${suffix}`) return deps.relationPage(await publicCall(`/v0/${plural}/${target}/${suffix}`), limit, offset);
  }
  for (const entity of ['person', 'character', 'subject', 'episode']) {
    const plural = entity === 'person' ? 'persons' : `${entity}s`;
    if (name === `get_${entity}_revisions`) return publicCall(`/v0/revisions/${plural}`, { query: { [`${entity}_id`]: args[`${entity}_id`], limit, offset } });
    if (name === `get_${entity}_revision`) return publicCall(`/v0/revisions/${plural}/${id('revision_id')}`);
  }
  if (name === 'get_single_episode_collection' || name === 'get_user_episode_collection') {
    const account = await deps.checkedAccount(signal);
    if (name === 'get_single_episode_collection') { const result = await deps.privateEpisode(id('episode_id'), account.id, signal); await deps.assertAccount(account.id, signal); return { ...result, account }; }
    // p1上游用truthiness判断type，type=0会返回所有类型；先完整核实再筛选和分页。
    const all = args.episode_type === 0 ? (await deps.allPrivateEpisodes(id('subject_id'), account.id, signal)).filter(ep => ep.type === 0) : undefined;
    const page = all ? { data: all.slice(offset, offset + limit), total: all.length, limit, offset }
      : deps.page(await deps.transport.account(`/p1/subjects/${id('subject_id')}/episodes`, { query: compact({ type: args.episode_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
    const data = page.data.map(item => canonicalEpisode(item));
    if (data.some(item => item.subject_id !== id('subject_id') || args.episode_type !== undefined && item.type !== args.episode_type) || new Set(data.map(item => item.id)).size !== data.length) throw new AppError('INVALID_RESPONSE', '章节归属、筛选范围或分页记录错误。');
    await deps.assertAccount(account.id, signal); return { ...page, data, account };
  }
  if (name === 'get_index' || name === 'get_index_subjects') {
    if (args.own === true) {
      const account = await deps.checkedAccount(signal);
      if (name === 'get_index') { const result = await deps.myIndex(id('index_id'), account.id, signal); await deps.assertAccount(account.id, signal); return { ...result, account }; }
      const page = deps.page(await deps.transport.account(`/p1/indexes/${id('index_id')}/related`, { query: compact({ cat: 0, type: args.subject_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
      await deps.assertAccount(account.id, signal); return { ...page, data: page.data.map(canonicalRelated), account };
    }
    if (name === 'get_index') return canonicalIndex(await publicCall(`/v0/indices/${id('index_id')}`));
    return publicCall(`/v0/indices/${id('index_id')}/subjects`, { query: compact({ type: args.subject_type, limit, offset }) });
  }
  if (typeof args.username === 'string') {
    const account = await deps.selfUser(args.username, signal); const username = account ? account.username : args.username; const urlUsername = encodeURIComponent(username);
    if (name === 'get_user_info') {
      if (!account) return publicCall(`/v0/users/${urlUsername}`);
      const user = obj(await publicCall(`/v0/users/${urlUsername}`), '用户公开资料');
      if (user.id !== account.id || user.username !== account.username) throw new AppError('ACCOUNT_CHANGED', '公开资料与当前登录账户不一致。');
      if (typeof user.nickname !== 'string' || typeof user.sign !== 'string' || !Number.isInteger(user.user_group)) throw new AppError('INVALID_RESPONSE', '用户公开资料字段不完整。');
      const avatar = obj(user.avatar, '用户头像');
      if (['large', 'medium', 'small'].some(key => typeof avatar[key] !== 'string')) throw new AppError('INVALID_RESPONSE', '用户头像字段不完整。');
      const result = compact({
        id: user.id, username: user.username, nickname: user.nickname, sign: user.sign, user_group: user.user_group,
        avatar: { large: avatar.large, medium: avatar.medium, small: avatar.small }, url: typeof user.url === 'string' ? user.url : undefined
      });
      await deps.assertAccount(account.id, signal); return result;
    }
    if (name === 'get_user_avatar') {
      if (!account) { const response = obj(await publicCall(`/v0/users/${urlUsername}/avatar`, { query: { type: args.avatar_type } })); return { username, avatar_type: args.avatar_type, url: response.Location }; }
      const user = obj(await deps.transport.account('/p1/me', { expectedAccountId: account.id }, signal));
      if (user.id !== account.id) throw new AppError('ACCOUNT_CHANGED', '头像账户与当前账户不一致。');
      const result = { username, avatar_type: args.avatar_type, url: obj(user.avatar, '头像')[String(args.avatar_type)] ?? null, account };
      await deps.assertAccount(account.id, signal); return result;
    }
    if (name === 'get_user_collections') {
      if (!account) {
        const raw = obj(await publicCall(`/v0/users/${urlUsername}/collections`, { query: compact({ subject_type: args.subject_type, type: args.collection_type, limit, offset }) }));
        if (!Array.isArray(raw.data)) throw new AppError('INVALID_RESPONSE', '公开收藏分页缺少数组。');
        for (const value of raw.data) {
          const row = obj(value); const interest = row.interest === undefined ? {} : obj(row.interest);
          if (row.private !== undefined && row.private !== false || interest.private !== undefined && interest.private !== false) {
            throw new AppError('PRIVATE_SCOPE', '公开收藏响应出现私密或非法可见性字段。');
          }
        }
        return context.account ? {
          ...raw, data: raw.data.map(value => {
            const item = obj(value); const interest = obj(item.interest, '公开收藏');
            if (item.private !== undefined && item.private !== false || interest.private !== undefined && interest.private !== false) throw new AppError('PRIVATE_SCOPE', '公开用户收藏响应出现私密或非法可见性字段。');
            return { ...canonicalCollection(value), private: false };
          })
        } : raw;
      }
      const page = deps.page(await deps.transport.account('/p1/collections/subjects', { query: compact({ subjectType: args.subject_type, type: args.collection_type, limit, offset }), expectedAccountId: account.id }, signal), limit, offset);
      const data = page.data.map(canonicalCollection);
      if (new Set(data.map(item => item.subject_id)).size !== data.length || data.some(item => args.subject_type !== undefined && obj(item.subject).subjectType !== args.subject_type || args.collection_type !== undefined && item.type !== args.collection_type)) throw new AppError('INVALID_RESPONSE', '收藏分页重复或筛选范围错误。');
      await deps.assertAccount(account.id, signal); return { ...page, data, account };
    }
    if (name === 'get_user_subject_collection') {
      if (account) { const result = await deps.myCollection(id('subject_id'), account.id, signal); await deps.assertAccount(account.id, signal); return { _record: result, account }; }
      try { return await publicCall(`/v0/users/${urlUsername}/collections/${id('subject_id')}`); }
      catch (error) { if (error instanceof AppError && error.code === 'BGM_HTTP_404') return null; throw error; }
    }
    for (const entity of ['character', 'person'] as const) {
      const plural = entity === 'person' ? 'persons' : 'characters';
      if (name === `get_user_${entity}_collections`) {
        if (!account) return publicCall(`/v0/users/${urlUsername}/collections/-/${plural}`, { query: { limit, offset } });
        const all = await deps.allAccount(`/p1/collections/${plural}`, account.id, {}, signal);
        return { data: all.slice(offset, offset + limit).map(item => ({ ...obj(item), collected: true })), total: all.length, limit, offset, account };
      }
      if (name === `get_user_${entity}_collection`) {
        if (account) { const result = await deps.myEntityCollection(plural, id(`${entity}_id`), account.id, signal); return { _record: result, account }; }
        try { return await publicCall(`/v0/users/${urlUsername}/collections/-/${plural}/${id(`${entity}_id`)}`); }
        catch (error) { if (error instanceof AppError && error.code === 'BGM_HTTP_404') return null; throw error; }
      }
    }
  }
  throw new AppError('UNKNOWN_TOOL', '工具没有固定 API 映射。');
}
}
