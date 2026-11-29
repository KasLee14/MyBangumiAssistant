import { subjectSummary, collectionPage } from '../../../contract/subject/subject-output.js';
import { collectionMatch, fullDate, dateMatches } from '../../../contract/read/collection-query.js';
import type { DateBounds } from '../../../contract/read/collection-query.js';
import { compact } from '../../../contract/value.js';
import { canonicalSubject } from '../../subject/lib/canonical.js';
import type { McpRequestOptions } from '../../../upstream/transport.js';
import type { McpWriteGuard } from '../../../contract/write-guard.js';
import type { McpBatchScope } from '../../../contract/batch-context.js';
import { normalizeCandidateDate, durationFacts } from '../../../contract/subject/subject-facts.js';
import { candidateSubjectForm } from './candidate-readers.js';
import { positive, obj } from '../../../contract/value.js';
import { validateToolArguments, findToolDefinition } from '../../../catalog/catalog.js';
import { subjectDetails, checkOutput, checkSubjectResponse } from '../../../contract/subject/subject-output.js';
import type { SubjectInclude } from '../../../contract/subject/subject-output.js';
import type { CollectionIndexInfo } from '../../read/lib/collection-reader.js';
import { PERSONAL_CANDIDATE_FIELDS } from '../../../contract/candidate/candidate-contract.js';
import { evaluateCandidateFacts } from '../../../contract/candidate/candidate-query.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { subjectPage } from '../../../contract/subject/subject-output.js';
import type { McpReadContext } from '../../../contract/read/read-context.js';
import { candidateRow, candidateSourceRef, mergeCandidateFacts, mergeCandidateSources, stableCandidateKey } from '../../../contract/candidate/candidate-store.js';
import type { RelationQueryArgs } from '../../../contract/relation/relation-contract.js';
import type { RelationReadPage } from '../../relation/lib/relation-query.js';
import { AppError } from '../../../../support/errors.js';
import type { AccessContext } from '../../../contract/access-context.js';
import type { ObjectValue } from '../../../contract/value.js';
import type { McpTransport } from '../../../upstream/transport.js';
import type { AccountReads } from '../../read/lib/account.js';
import type { ResourceCache } from '../../resource/lib/cache.js';
import type { RelationQuery } from '../../relation/lib/relation-query.js';
import { CandidateStore, type CandidateBinding } from '../../../contract/candidate/candidate-store.js';
import { CandidateQuery } from '../../../contract/candidate/candidate-query.js';
import { CandidateReaders } from './candidate-readers.js';
import { PersonCandidates } from '../../../contract/candidate/person-candidates.js';
import { CollectionReader, type CollectionReadBinding, type CollectionSourceRow, type CollectionSourceScope, type CollectionLookup } from '../../read/lib/collection-reader.js';
import { candidatePresentationSet } from './candidate-presentation.js';
import { prepareCandidateOutput } from './candidate-output.js';
import { effectiveCandidateOutputArgs, type CandidateOutputArgs } from '../../../contract/candidate/candidate-output-contract.js';
import { CANDIDATE_FIELDS, checkCandidateResponse, type CandidateSeed, type CandidateSource, type CandidateQueryArgs, type CandidateRow, type CandidateField, type CandidateFactPatch, type CandidateSourceReadState } from '../../../contract/candidate/candidate-contract.js';
import type { CandidateLineageResponse } from '../../../contract/relation/relation-contract.js';
import { relationPage as relationPageOf, page as pageOf } from '../../read/lib/pages.js';
import { planRead } from '../../read/lib/read-routing.js';
import { isDeepStrictEqual } from 'node:util';

/**
 * 候选漏斗
 *
 * 职责：候选集合的资格、字段投影、来源合并与续读，收藏窗口读取，以及候选/收藏/来源三种引用的生命周期。
 * 边界：只经注入的读取与 NSFW 能力访问上游；身份、轮次、缓存代际和写入授权在调用方，不在这里判断。
 */

export interface FunnelDeps {
  readonly transport: McpTransport;
  readonly cache: ResourceCache;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  checkedAccount(signal?: AbortSignal): Promise<{ id: number; username: string }>;
  readResource(path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  nsfw(context: AccessContext, signal?: AbortSignal, fresh?: boolean): Promise<void>;
  allowNsfw(context: AccessContext, signal?: AbortSignal): Promise<boolean>;
  hasNsfw(value: unknown): boolean;
  gateNsfw(value: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  callScoped(name: string, argumentsValue: unknown, signal?: AbortSignal, guard?: McpWriteGuard, batch?: McpBatchScope): Promise<unknown>;
  dispatch(name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown>;
  relations(): RelationQuery;
  personCandidates(): PersonCandidates;
  readonly readContexts: AsyncLocalStorage<McpReadContext>;
  readonly relationSources: Map<string, { turnId: string; raw: unknown[]; context: AccessContext }>;
  readonly relationRun: AsyncLocalStorage<{ context: AccessContext; binding: CandidateBinding }>;
  readonly relationCapture: AsyncLocalStorage<{ raw?: unknown[]; allowAccount: boolean }>;
}
type CandidateDetailCapture = {
  allowAccount: boolean; binding: CandidateBinding; context: AccessContext;
  raw?: ObjectValue; source?: AccessContext['source']; accountId?: number | null
};
export class CandidateFunnel {
  readonly candidates = new CandidateStore();
  readonly collections = new CollectionReader();
  private readonly collectionCandidates = new Map<string, { turnId: string; ref: string; inputRef: string }>();
  private readonly sourceCandidateStages = new Map<string, { turnId: string; ref: string; inputRef: string; sourceRef: string }>();
  readonly candidateDetailCapture = new AsyncLocalStorage<{ allowAccount: boolean; binding: CandidateBinding; context: AccessContext; raw?: ObjectValue; source?: AccessContext['source']; accountId?: number | null }>();
  private readonly candidateWork = new AsyncLocalStorage<number>();
  private nativeCandidateDetailEpoch = 0;

  constructor(private readonly deps: FunnelDeps) {}

  public candidateBinding(context: AccessContext, ref?: string): CandidateBinding {
    const turnId = this.candidateOwner();
    return {
      turnId, accountId: context.account?.id ?? null,
      scopeKey: ref ? this.candidates.peekBinding(ref, turnId).binding.scopeKey : context.account ? `account:${context.account.id}` : 'public:sfw'
    };
  }
  public collectionBinding(context: AccessContext, ref?: string): CollectionReadBinding {
    const readContextId = this.candidateOwner();
    return ref ? { ...this.collections.peek(ref, readContextId).binding, accountId: context.account?.id ?? null }
      : { readContextId, accountId: context.account?.id ?? null, source: context.account ? 'p1' : 'v0' };
  }
  public candidateSeed(value: ObjectValue, personal?: ObjectValue): CandidateSeed {
    const facts = Object.fromEntries(CANDIDATE_FIELDS.filter(field => Object.hasOwn(value, field)).map(field => [field, value[field]]));
    if (Object.hasOwn(value, 'date')) facts.date = normalizeCandidateDate(value.date);
    facts.subjectForm = candidateSubjectForm(value);
    if (Object.hasOwn(value, 'infobox')) Object.assign(facts, durationFacts(value));
    if (personal) {
      facts.collectionState = 'collected';
      for (const field of ['collectionStatus', 'personalRating', 'personalTags', 'personalComment']) facts[field] = personal[field] ?? null;
    }
    return { id: positive(value.id), facts };
  }
  public candidateOwner(): string { return this.deps.readContexts.getStore()?.turnId ?? 'embedded'; }
  public candidateShouldYield(): boolean { const deadline = this.candidateWork.getStore(); return deadline !== undefined && performance.now() >= deadline; }
  public clearCandidateDetails(turnId?: string): void {
    this.nativeCandidateDetailEpoch++;
    this.deps.cache.invalidate(turnId);
  }
  public candidateDetailKey(context: AccessContext, binding: CandidateBinding, id: number): string | undefined {
    return binding.turnId === 'embedded' ? undefined
      : JSON.stringify([binding.turnId, binding.accountId, binding.scopeKey, context.nsfw.preference, context.nsfw.allowed, id]);
  }
  public cacheCandidateDetails(value: ObjectValue, context: AccessContext, binding: CandidateBinding, id: number, scopeContext: AccessContext): void {
    if (binding.turnId !== this.candidateOwner() || binding.accountId !== (scopeContext.account?.id ?? null)
      || context.account !== null && context.account.id !== binding.accountId) return;
    const key = this.candidateDetailKey(scopeContext, binding, id);
    if (!key) return;
    try {
      this.deps.cache.putRaw(key, value, context, binding.turnId);
    } catch {
      /* 无法缓存时，已验证的读取仍然有效。 */
    }
  }
  public candidateReads(context: AccessContext, binding: CandidateBinding, username = '-'): CandidateReaders {
    return new CandidateReaders({
      image: async (id, signal) => obj(await this.deps.callScoped('get_subject_image', { subject_id: id }, signal)),
      details: async (id, include, signal) => {
        signal?.throwIfAborted();
        const request = validateToolArguments('get_subject_details', { subject_id: id, include });
        if (binding.turnId !== this.candidateOwner()) throw new AppError('CANDIDATE_SCOPE_MISMATCH', '候选详情缓存不属于当前读取轮次。');
        if (binding.accountId !== (context.account?.id ?? null)) throw new AppError('ACCOUNT_CHANGED', '候选详情读取账户与本阶段账户不一致。');
        const key = this.candidateDetailKey(context, binding, id);
        const cached = key ? this.deps.cache.getRaw(key) : undefined;
        const capture: CandidateDetailCapture = { allowAccount: context.account !== null, binding, context };
        const epoch = this.nativeCandidateDetailEpoch;
        const cachedRestricted = cached && (cached.raw.nsfw === true || cached.context.nsfwApplied);
        if (cachedRestricted && (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false))
          throw new AppError('NSFW_SCOPE_MISMATCH', '已缓存候选详情超出本阶段可见范围。');
        const value: ObjectValue = cached
          ? { ...subjectDetails(cached.raw, request.include as SubjectInclude[], id), accessContext: structuredClone(cached.context) }
          : obj(await this.candidateDetailCapture.run(capture, () => this.deps.callScoped('get_subject_details', request, signal)));
        const nativeContext = value.accessContext as AccessContext;
        if (nativeContext.account && nativeContext.account.id !== binding.accountId) throw new AppError('ACCOUNT_CHANGED', '候选详情原生账户与本阶段账户不一致。');
        const restricted = value.nsfw === true || (value.accessContext as AccessContext).nsfwApplied;
        if (restricted && (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false))
          throw new AppError('NSFW_SCOPE_MISMATCH', '候选补字段超出本阶段明确的可见范围。');
        const definition = findToolDefinition('get_subject_details');
        checkOutput(definition.outputSchema!, { value }); checkSubjectResponse('get_subject_details', value, request, definition.inputSchema);
        if (cached && key) { this.deps.cache.putRaw(key, cached.raw, cached.context, binding.turnId); }
        else if (epoch === this.nativeCandidateDetailEpoch && capture.raw && capture.source === nativeContext.source
          && capture.accountId === (nativeContext.account?.id ?? null)) {
          this.cacheCandidateDetails(capture.raw, nativeContext, binding, id, context);
        }
        if (cached) value.candidateCacheSupplementOnly = true;
        value.candidateRequiresNsfw = restricted;
        return value;
      },
      collection: async (id, signal) => {
        const value = obj(await this.deps.callScoped('get_user_subject_collection', { username, subject_id: id }, signal));
        const nativeContext = value.accessContext as AccessContext;
        if (username === '-' && nativeContext.account?.id !== context.account?.id) throw new AppError('ACCOUNT_CHANGED', '候选个人记录账户与本阶段账户不一致。');
        if (nativeContext.nsfwApplied) {
          await this.deps.nsfw(context, signal, true);
          if (context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '个人记录的NSFW可见范围已改变。');
          value.candidateRequiresNsfw = true;
        }
        return value;
      },
      relations: async (id, signal) => {
        const result = obj(await this.deps.callScoped('get_subject_relations', { subject_id: id, limit: 100 }, signal));
        const restricted = (result.data as ObjectValue[]).some(row => row.nsfw === true) || (result.accessContext as AccessContext).nsfwApplied;
        if (restricted && (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false))
          throw new AppError('NSFW_SCOPE_MISMATCH', '候选关系证据超出本阶段明确的可见范围。');
        result.candidateRequiresNsfw = restricted;
        result.data = (result.data as ObjectValue[]).map(row => ({
          id: row.id, relation: row.relation ?? null,
          name: row.name ?? null, nameCn: row.nameCn ?? null, subjectType: row.subjectType ?? null, url: row.url
        }));
        return result;
      },
    });
  }
  public async executeCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal, options?: { processIds?: number[]; preserveInput?: boolean; filterAlreadyApplied?: boolean; hydrateProjection?: boolean; freshSource?: boolean; stageRef?: string }): Promise<ObjectValue> {
    const binding = this.candidateBinding(context, typeof args.candidate_ref === 'string' ? args.candidate_ref : undefined);
    if (typeof args.candidate_ref === 'string') {
      const origin = this.candidates.get(args.candidate_ref, binding);
      const completeOrigin = origin.continuation ? this.candidates.get(origin.continuation.originRef, binding) : origin;
      if (origin.requiresNsfw || completeOrigin.requiresNsfw || [...origin.rows, ...completeOrigin.rows].some(row => row.facts.nsfw === true || row.requiresNsfw)) {
        if (!context.account) throw new AppError('NSFW_SCOPE_CHANGED', '候选快照含账户可见资料，当前读取缺少匹配权限。');
        if (!options?.freshSource || context.nsfw.allowed !== true) await this.deps.nsfw(context, signal, true);
        if (context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '候选快照的NSFW可见范围已改变，请重新读取适用范围。');
      }
    }
    const query = new CandidateQuery(this.candidates, {
      shouldYield: () => this.candidateShouldYield(),
      loadFacts: (row, fields, include, activeSignal) => this.loadCandidateFacts(row, fields, include, context, binding, activeSignal, args)
    });
    return await query.execute(args as CandidateQueryArgs, binding, context, signal, options) as unknown as ObjectValue;
  }
  public collectionIndexSource(index: CollectionIndexInfo, binding: CollectionReadBinding): CandidateSource {
    return {
      tool: 'query_user_collections', source: binding.source, scope: JSON.stringify(index.scope), complete: index.sourceComplete,
      scannedCount: index.scannedCount, total: index.total, nextOffset: index.nextOffset, privateRecords: 'included'
    };
  }
  public collectionLookupPatch(row: CandidateRow, fields: readonly CandidateField[], lookup: CollectionLookup): CandidateFactPatch {
    const sameMedia = row.fieldStates.subjectType === 'known' && row.facts.subjectType === lookup.scope.subject_type;
    const patch: CandidateFactPatch = { facts: {}, fieldStates: {}, excludesCollectionTypes: sameMedia ? lookup.excludesCollectionTypes : [] };
    if (!sameMedia) return patch;
    const personal = fields.filter(field => PERSONAL_CANDIDATE_FIELDS.includes(field));
    for (const field of personal) if (lookup.fieldStates[field as keyof typeof lookup.fieldStates] === 'known') {
      patch.facts[field] = lookup.personalFacts[field as keyof typeof lookup.personalFacts]; patch.fieldStates![field] = 'known';
    }
    if (lookup.membership === 'not_collected') {
      patch.facts.collectionState = 'not_collected'; patch.fieldStates!.collectionState = 'known';
      for (const field of personal) if (!Object.hasOwn(patch.facts, field)) { patch.facts[field] = null; patch.fieldStates![field] = 'unknown'; }
      patch.resolvedFields = personal;
    }
    return patch;
  }
  public async loadCandidateFacts(row: CandidateRow, fields: CandidateField[], include: string[], context: AccessContext,
    binding: CandidateBinding, activeSignal: AbortSignal | undefined, args: CandidateQueryArgs): Promise<CandidateFactPatch> {
    const reads = this.candidateReads(context, binding, binding.scopeKey.startsWith('public:collections:') ? binding.scopeKey.slice('public:collections:'.length) : '-');
    let patch: CandidateFactPatch = { facts: {} };
    let missing = fields;
    const collectionRef = typeof args.collection_ref === 'string' ? args.collection_ref : undefined;
    if (collectionRef) {
      const collectionBinding = this.collectionBinding(context, collectionRef);
      const lookup = this.collections.lookup(collectionRef, [row.id], collectionBinding)[0]!;
      patch = this.collectionLookupPatch(row, fields, lookup);
      const index = this.collections.indexInfo(collectionRef, collectionBinding);
      if (index.requiresNsfw) {
        await this.deps.nsfw(context, activeSignal, true);
        if (context.nsfw.allowed !== true || context.nsfw.preference === false)
          throw new AppError('NSFW_SCOPE_CHANGED', '收藏引用所需NSFW权限已改变。');
      }
      patch.sources = [this.collectionIndexSource(index, collectionBinding)]; patch.requiresNsfw = index.requiresNsfw;
      missing = fields.filter(field => !Object.hasOwn(patch.facts, field));
      if (lookup.scope.collection_type !== undefined && missing.some(field => PERSONAL_CANDIDATE_FIELDS.includes(field))) {
        const state = evaluateCandidateFacts(mergeCandidateFacts(row, patch), args.filter ?? {});
        if (state.result === 'unknown' && state.missingFields.some(field => missing.includes(field) && PERSONAL_CANDIDATE_FIELDS.includes(field)))
          throw new AppError('CREF_COVERAGE_INSUFFICIENT', '当前收藏引用只有单一状态，不能核实本次个人条件缺口；旧窄引用保持。请另起query_user_collections，省略collection_type和collection_ref建立全状态来源，再用原母candidate_ref及原条件重新筛选，不带旧cursor。');
      }
    }
    if (missing.length) {
      const fetched = await reads.load(mergeCandidateFacts(row, patch), missing, include, activeSignal);
      patch = {
        ...patch, facts: { ...patch.facts, ...fetched.facts }, fieldStates: { ...patch.fieldStates, ...fetched.fieldStates },
        failureCodes: { ...patch.failureCodes, ...fetched.failureCodes },
        resolvedFields: [...new Set([...(patch.resolvedFields ?? []), ...(fetched.resolvedFields ?? [])])],
        requiresNsfw: patch.requiresNsfw === true || fetched.requiresNsfw === true,
        sources: [...(patch.sources ?? []), ...(fetched.sources ?? [])]
      };
    }
    return patch;
  }
  public async expandCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<unknown> {
    const binding = this.candidateBinding(context, String(args.candidate_ref));
    const origin = this.candidates.get(String(args.candidate_ref), binding);
    if (binding.scopeKey.startsWith('public:collections:')) {
      const filters = [obj(args.filter ?? {}), ...((obj(args.filter ?? {}).any_of as ObjectValue[] | undefined) ?? [])];
      const personal = (args.fields as string[] | undefined)?.some(field => PERSONAL_CANDIDATE_FIELDS.includes(field as CandidateField))
        || filters.some(filter => ['personal_rating', 'personal_tags', 'collection_types', 'exclude_collection_types'].some(key => filter[key] !== undefined));
      const sameOwner = typeof args.collection_ref === 'string'
        && binding.scopeKey === `public:collections:${this.collections.peek(args.collection_ref, binding.turnId).scope.username}`;
      if ((args.include as string[] | undefined)?.includes('own_collection') || personal && !sameOwner)
        throw new AppError('CANDIDATE_SCOPE_MISMATCH', '第三方父范围与本人子收藏不能共用事实命名空间；请以明确子作品ID另建本人候选集合，并保留原关系引用回溯。');
    }
    if (origin.requiresNsfw || origin.rows.some(row => row.facts.nsfw === true || row.requiresNsfw)) {
      await this.deps.nsfw(context, signal, true);
      if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '关联父快照的可见范围已改变。');
    }
    return this.deps.relationRun.run({ context, binding }, () => this.deps.relations().execute(args as RelationQueryArgs, binding, context, signal));
  }
  public async readCandidateRelations(parentId: number, offset: number, limit: number, signal?: AbortSignal): Promise<RelationReadPage> {
    const run = this.deps.relationRun.getStore();
    if (!run) throw new AppError('INTERNAL_ERROR', '关联读取缺少宿主上下文。');
    const key = JSON.stringify([run.binding, parentId]);
    let cached = this.deps.relationSources.get(key), result: ObjectValue;
    if (!cached) {
      const capture: { raw?: unknown[]; allowAccount: boolean } = { allowAccount: run.context.account !== null };
      result = obj(await this.deps.relationCapture.run(capture, () => this.deps.callScoped('get_subject_relations', { subject_id: parentId, limit, offset: 0 }, signal)));
      if (!capture.raw) throw new AppError('INVALID_RESPONSE', '关联来源缺少完整已核实数组。');
      cached = { turnId: run.binding.turnId, raw: capture.raw, context: structuredClone(result.accessContext as AccessContext) };
      this.deps.relationSources.set(key, cached);
    } else result = {};
    const nativeContext = structuredClone(cached.context);
    if (nativeContext.account && nativeContext.account.id !== run.context.account?.id) throw new AppError('ACCOUNT_CHANGED', '关联资料来源账户与当前阶段不一致。');
    if (nativeContext.nsfwApplied) {
      await this.deps.nsfw(run.context, signal, true);
      if (run.context.nsfw.allowed !== true || run.context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '关联来源的NSFW权限已改变。');
      nativeContext.nsfw = structuredClone(run.context.nsfw);
    }
    {
      const rawPage = relationPageOf(cached.raw, limit, offset);
      const page = await this.deps.gateNsfw(this.deps.hasNsfw(cached.raw) ? { ...rawPage, nsfw: true } : rawPage, nativeContext, signal);
      result = { ...subjectPage(page, { subject_id: parentId, limit, offset }, true), accessContext: nativeContext };
      checkSubjectResponse('get_subject_relations', result, { subject_id: parentId, limit, offset });
    }
    const restricted = nativeContext.nsfwApplied || (result.data as ObjectValue[]).some(row => row.nsfw === true);
    if (restricted && (!run.context.account || run.context.nsfw.allowed !== true || run.context.nsfw.preference === false))
      throw new AppError('NSFW_SCOPE_MISMATCH', '关联目标资料超出当前阶段可见范围。');
    return { ...result, candidateRequiresNsfw: restricted } as unknown as RelationReadPage;
  }
  public async refineCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    if (Array.isArray(args.subject_ids) && typeof args.collection_ref !== 'string') {
      const initial = this.candidates.create({
        binding: this.candidateBinding(context), rows: (args.subject_ids as number[]).map(id => ({ id, facts: {} })),
        ...(context.account ? { visibility: 'self' as const, account: context.account } : { visibility: 'public' as const })
      });
      const rewritten: ObjectValue = { ...args, candidate_ref: initial.ref }; delete rewritten.subject_ids;
      const response = await this.refineCandidates(rewritten, context, signal); response.scope = { ...args }; return response;
    }
    if (typeof args.candidate_ref === 'string') {
      const stored = this.candidates.peekBinding(args.candidate_ref, this.candidateOwner());
      if (stored.binding.scopeKey.startsWith('public:collections:') && (args.include as string[] | undefined)?.includes('own_collection')) throw new AppError('CANDIDATE_SCOPE_MISMATCH', '公开第三方收藏不能作为本人收藏，需以作品ID重建本人范围。');
    }
    if (typeof args.collection_ref === 'string' && Array.isArray(args.subject_ids)) {
      const scope = this.collections.peek(args.collection_ref, this.candidateOwner()).scope;
      const actual = { ...this.candidateBinding(context), ...(scope.username === '-' ? {} : { scopeKey: `public:collections:${scope.username}` }) };
      const snapshot = this.collections.snapshot(args.collection_ref, this.collectionBinding(context, args.collection_ref));
      if (snapshot.rows.some(row => row.subject.nsfw === true)) {
        await this.deps.nsfw(context, signal, true);
        if (context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '收藏快照的NSFW可见范围已改变，请重新读取。');
      }
      const source: CandidateSource = {
        tool: 'query_user_collections', source: snapshot.coverage.source, scope: JSON.stringify(snapshot.scope),
        complete: snapshot.coverage.sourceComplete, scannedCount: snapshot.coverage.scannedCount, total: snapshot.coverage.collectionTotal,
        nextOffset: snapshot.coverage.sourceNextOffset, privateRecords: snapshot.coverage.privateRecords
      };
      const initial = this.candidates.create({
        binding: actual, rows: (args.subject_ids as number[]).map(id => ({ id, facts: {} })), sources: [source],
        visibility: scope.username === '-' ? 'self' : 'public', ...(scope.username === '-' && context.account ? { account: context.account } : {})
      });
      const rewritten: ObjectValue = { ...args, candidate_ref: initial.ref }; delete rewritten.subject_ids;
      const response = await this.refineCandidates(rewritten, context, signal); response.scope = { ...args }; return response;
    }
    if (typeof args.collection_ref === 'string' && typeof args.candidate_ref === 'string') {
      const binding = this.candidateBinding(context, args.candidate_ref);
      const set = this.candidates.get(args.candidate_ref, binding);
      if (set.requiresNsfw) {
        await this.deps.nsfw(context, signal, true);
        if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '候选祖先来源的可见权限已改变，请重新读取。');
      }
      const lookups = this.collections.lookup(args.collection_ref, set.rows.map(row => row.id), this.collectionBinding(context, args.collection_ref));
      const updated = new Map(set.rows.map(row => [row.id, row]));
      for (const lookup of lookups) {
        if (set.rows.find(row => row.id === lookup.subjectId)?.facts.subjectType !== lookup.scope.subject_type) continue;
        const facts = Object.fromEntries(PERSONAL_CANDIDATE_FIELDS.filter(field => lookup.fieldStates[field as keyof typeof lookup.fieldStates] === 'known')
          .map(field => [field, lookup.personalFacts[field as keyof typeof lookup.personalFacts]]));
        updated.set(lookup.subjectId, mergeCandidateFacts(updated.get(lookup.subjectId)!, { facts, excludesCollectionTypes: lookup.excludesCollectionTypes }));
      }
      const snapshot = this.collections.snapshot(args.collection_ref, this.collectionBinding(context, args.collection_ref));
      if (set.binding.scopeKey.startsWith('public:collections:') && set.binding.scopeKey !== `public:collections:${snapshot.scope.username}`)
        throw new AppError('CANDIDATE_SCOPE_MISMATCH', '不能将不同用户的个人字段合并到同一候选事实范围。');
      if (snapshot.rows.some(row => row.subject.nsfw === true)) {
        await this.deps.nsfw(context, signal, true);
        if (context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '收藏快照的NSFW可见范围已改变，请重新读取。');
      }
      const source: CandidateSource = {
        tool: 'query_user_collections', source: snapshot.coverage.source, scope: JSON.stringify(snapshot.scope),
        complete: snapshot.coverage.sourceComplete, scannedCount: snapshot.coverage.scannedCount, total: snapshot.coverage.collectionTotal,
        nextOffset: snapshot.coverage.sourceNextOffset, privateRecords: snapshot.coverage.privateRecords
      };
      const privateJoin = snapshot.scope.username === '-';
      const joined = this.candidates.create({
        binding: privateJoin ? binding : { ...binding, scopeKey: `public:collections:${snapshot.scope.username}` }, rows: [...updated.values()], sources: [...set.sources, source], parentRef: set.ref,
        // 续查仍属于原资格阶段，旧游标的未处理量由该阶段继续消化；真正祖先的缺口仍由store继承。
        inheritParentQualification: args.cursor === undefined,
        ...(set.reportedSources ? { reportedSources: set.reportedSources } : {}),
        requiresNsfw: set.requiresNsfw || snapshot.rows.some(row => row.subject.nsfw === true),
        visibility: privateJoin ? 'self' : set.visibility, ...(privateJoin && context.account ? { account: context.account } : set.account ? { account: set.account } : {}),
        ...(set.continuation ? { continuation: set.continuation } : {})
      });
      const response = await this.executeCandidates({ ...args, candidate_ref: joined.ref }, context, signal);
      response.scope = { ...args };
      const currentIndex = this.collections.indexInfo(args.collection_ref, this.collectionBinding(context, args.collection_ref));
      const collectionScope = { ...currentIndex.scope, sourceComplete: currentIndex.sourceComplete };
      response.collectionScope = collectionScope;
      checkCandidateResponse(response, args, findToolDefinition('refine_subject_candidates').inputSchema, collectionScope);
      return response;
    }
    return this.executeCandidates(args, context, signal);
  }
  public updateSourceInput(ref: string, binding: CandidateBinding, seeds: CandidateSeed[], sources: CandidateSource[], sort?: unknown) {
    const prior = this.candidates.get(ref, binding), rows = new Map(prior.rows.map(row => [row.id, row]));
    let duplicates = 0;
    for (const seed of seeds) {
      const previous = rows.get(seed.id); if (previous) duplicates++;
      rows.set(seed.id, previous ? mergeCandidateFacts(previous, seed) : candidateRow(seed));
    }
    const orderedRows = [...rows.values()];
    if (sort === 'date_asc' || sort === 'date_desc') orderedRows.sort((a, b) => (sort === 'date_asc' ? 1 : -1)
      * String(a.facts.date ?? '').localeCompare(String(b.facts.date ?? '')) || a.id - b.id);
    return this.candidates.create({
      ...prior, binding, replaceRef: ref, refRole: 'input', rows: orderedRows,
      sources: mergeCandidateSources(prior.sources, sources), changedIds: [...new Set(seeds.map(seed => seed.id))],
      duplicateCount: prior.duplicateCount + duplicates
    });
  }
  public async recallCandidates(name: string, result: ObjectValue, args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    // 投影前保留原生身份、分页和日期精度校验，读取进度只继承同绑定的显式merge链。
    checkSubjectResponse(name, { ...result, accessContext: context }, args, findToolDefinition(name).inputSchema);
    const page = obj(result.page);
    const rows = (result.data as ObjectValue[]).map(row => name === 'get_user_collections' ? this.candidateSeed(obj(row.subject), row) : this.candidateSeed(row));
    const workFields = new Set(['offset', 'limit', 'merge_ref', 'result_mode', 'response_view', 'fields', 'include',
      'hydrate_fields', 'coverage_mode', 'cursor', 'collection_ref', 'source_limit']);
    const nativeScope = Object.fromEntries(Object.entries(obj(result.scope)).filter(([key]) => !workFields.has(key)));
    const binding = this.candidateBinding(context, typeof args.merge_ref === 'string' ? args.merge_ref : undefined);
    if (name === 'get_user_collections' && args.username !== '-') binding.scopeKey = `public:collections:${String(args.username)}`;
    const source: CandidateSource = {
      tool: name, source: context.source,
      scope: JSON.stringify(stableCandidateKey(nativeScope)), complete: false, scannedCount: 0, total: typeof page.total === 'number' ? page.total : null,
      nextOffset: page.nextOffset as number | null, privateRecords: result.visibility === 'self' ? 'included' : name === 'get_user_collections' ? 'public_only' : 'not_applicable'
    };
    const previous = typeof args.merge_ref === 'string' ? this.candidates.get(args.merge_ref, binding).sources
      .find(value => candidateSourceRef(value) === candidateSourceRef(source)) : undefined;
    const prior = previous?.readState, offset = Number(page.offset), dateWindow = name === 'browse_subjects' ? obj(result.filterCoverage) : undefined;
    const excluded = Number(page.excludedNsfwCount ?? 0), unknown = Number(page.unknownNsfwCount ?? 0);
    const visibleUnknown = rows.filter(row => row.facts.nsfw === null || row.facts.nsfw === undefined).length;
    const currentKind = (page.totalKind ?? (source.total === null ? 'unknown' : name === 'search_subjects' ? 'estimated' : 'exact')) as CandidateSourceReadState['totalKind'];
    const stableTotal = !prior || currentKind !== 'exact' || prior.totalKind !== 'exact' || previous!.total === source.total;
    const readState: CandidateSourceReadState = {
      revision: performance.now(), firstOffset: prior?.firstOffset ?? offset,
      pagesRead: (prior?.pagesRead ?? 0) + 1, continuous: prior ? prior.continuous && previous!.nextOffset === offset && stableTotal : offset === 0,
      totalKind: prior && (prior.totalKind !== currentKind || !stableTotal) ? 'unknown' : currentKind,
      excludedNsfwCount: (prior?.excludedNsfwCount ?? 0) + excluded,
      unknownNsfwCount: (prior?.unknownNsfwCount ?? 0) + unknown + visibleUnknown
    };
    if (dateWindow) {
      const old = prior?.filterCoverage, unknownIds = [...new Set([...(old?.unknownDateSubjectIds ?? []), ...(dateWindow.unknownDateSubjectIds as number[])])];
      readState.filterCoverage = {
        scope: 'source_sequence', scannedCount: (old?.scannedCount ?? 0) + Number(dateWindow.scannedCount),
        matchedCount: (old?.matchedCount ?? 0) + Number(dateWindow.matchedCount), unknownDateCount: unknownIds.length,
        unknownDateSubjectIds: unknownIds, complete: unknownIds.length === 0
      };
    }
    source.scannedCount = (previous?.scannedCount ?? 0) + Number(dateWindow?.scannedCount ?? page.returnedCount) + excluded + unknown;
    source.readState = readState;
    source.complete = name !== 'search_subjects' && readState.totalKind === 'exact' && readState.continuous && readState.firstOffset === 0
      && source.nextOffset === null && source.total !== null && source.scannedCount === source.total && readState.excludedNsfwCount === 0
      && readState.unknownNsfwCount === 0 && readState.filterCoverage?.complete !== false;
    const previousStage = typeof args.merge_ref === 'string' ? this.sourceCandidateStages.get(args.merge_ref) : undefined;
    const reusableStage = previousStage?.sourceRef === candidateSourceRef(source) ? previousStage : undefined;
    const set = reusableStage ? this.updateSourceInput(reusableStage.inputRef, binding, rows, [source])
      : typeof args.merge_ref === 'string' ? this.candidates.merge(args.merge_ref, binding, rows, [source])
        : this.candidates.create({ binding, rows, sources: [source], visibility: result.visibility as 'public' | 'self', ...(result.account ? { account: result.account as { id: number; username: string } } : {}) });
    const executeArgs = { ...args, candidate_ref: set.ref };
    const projected = await this.executeCandidates(executeArgs, context, signal, { processIds: set.changedIds, preserveInput: true, filterAlreadyApplied: true, hydrateProjection: false, freshSource: true, ...(reusableStage ? { stageRef: reusableStage.ref } : {}) });
    const sourceStage = { turnId: binding.turnId, ref: String(projected.candidateRef), inputRef: set.ref, sourceRef: candidateSourceRef(source) };
    this.sourceCandidateStages.set(String(projected.candidateRef), sourceStage); this.sourceCandidateStages.set(String(projected.resultRef), sourceStage);
    projected.scope = { ...args }; projected.sourcePage = structuredClone(page); return projected;
  }
  public async readCollectionWindow(scope: CollectionSourceScope, context: AccessContext, offset: number, limit: number, signal?: AbortSignal): Promise<unknown> {
    const pageArgs = validateToolArguments('get_user_collections', { ...scope, offset, limit });
    const raw = obj(await this.deps.dispatch('get_user_collections', pageArgs, context, signal));
    const visible: ObjectValue[] = []; let excludedNsfwCount = 0, unknownNsfwCount = 0;
    for (const row of raw.data as ObjectValue[]) {
      const subject = subjectSummary(obj(row.subject));
      if (subject.nsfw === null) { unknownNsfwCount++; continue; }
      if (subject.nsfw && (!context.account || !await this.deps.allowNsfw(context, signal))) { excludedNsfwCount++; continue; }
      visible.push(row);
    }
    const nextOffset = offset + (raw.data as ObjectValue[]).length < Number(raw.total) ? offset + limit : null;
    const gated = {
      ...raw, data: visible, excludedNsfwCount, unknownNsfwCount,
      sourceNextOffset: nextOffset, sourceHasMore: nextOffset !== null
    };
    const page = collectionPage(gated, pageArgs);
    const comments = new Map((gated.data as ObjectValue[]).map(row => [Number(row.subject_id ?? obj(row.subject).id), typeof row.comment === 'string' ? row.comment : null]));
    page.data = page.data.map(row => ({
      ...row, personalComment: comments.get(Number(row.subjectId)) ?? null,
      ...(scope.username === '-' ? {} : { private: false })
    }));
    return page;
  }
  public async queryCollectionCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    const binding = this.collectionBinding(context, typeof args.collection_ref === 'string' ? args.collection_ref : undefined);
    const filter: ObjectValue = { ...obj(args.filter ?? {}), ...(args.air_date ? { air_date: args.air_date } : {}) };
    const snapshotScope = typeof args.collection_ref === 'string'
      ? this.collections.peek(args.collection_ref, this.candidateOwner()).scope : undefined;
    // 只按显式来源参数或原引用scope读取；filter不改变后续可复用的证据范围。
    const sourceCollectionType = args.collection_type === undefined ? snapshotScope?.collection_type : Number(args.collection_type);
    const sourceScope: CollectionSourceScope = {
      username: String(args.username), subject_type: Number(args.subject_type),
      ...(sourceCollectionType === undefined ? {} : { collection_type: sourceCollectionType })
    };
    const read = await this.collections.read({
      ...sourceScope, filter,
      ...(args.source_limit === undefined ? {} : { source_limit: Number(args.source_limit) }), ...(args.collection_ref ? { collection_ref: String(args.collection_ref) } : {})
    }, binding,
      (offset, limit) => this.readCollectionWindow(sourceScope, context, offset, limit, signal), signal, () => this.candidateShouldYield());
    const source: CandidateSource = {
      tool: 'query_user_collections', source: read.coverage.source, scope: JSON.stringify(read.scope),
      complete: read.coverage.sourceComplete, scannedCount: read.coverage.scannedCount, total: read.coverage.collectionTotal,
      nextOffset: read.coverage.sourceNextOffset, privateRecords: read.coverage.privateRecords
    };
    const candidateBinding = { ...this.candidateBinding(context), ...(args.username === '-' ? {} : { scopeKey: `public:collections:${String(args.username)}` }) };
    const sourceRows = [...read.rows, ...read.unknownRows];
    if (args.sort === 'date_asc' || args.sort === 'date_desc') sourceRows.sort((a, b) => (args.sort === 'date_asc' ? 1 : -1) * String(a.subject.date ?? '').localeCompare(String(b.subject.date ?? '')) || a.subjectId - b.subjectId);
    const seeds = sourceRows.map(row => this.candidateSeed(row.subject as unknown as ObjectValue, row as unknown as ObjectValue));
    const stageKey = JSON.stringify(stableCandidateKey([candidateBinding, read.collectionRef, filter, args.fields ?? ['id', 'name', 'nameCn', 'subjectType'], args.include ?? [], args.sort]));
    const previous = this.collectionCandidates.get(stageKey);
    const set = previous ? this.updateSourceInput(previous.inputRef, candidateBinding, seeds, [source], args.sort) : this.candidates.create({
      binding: candidateBinding, rows: seeds,
      sources: [source], visibility: args.username === '-' ? 'self' : 'public', ...(args.username === '-' && context.account ? { account: context.account } : {})
    });
    const projected = await this.executeCandidates({ ...args, filter, candidate_ref: set.ref, collection_ref: read.collectionRef }, context, signal,
      // 来源续读新增记录后重新核对完整已缓存snapshot，resultRef包含前窗已通过成员。
      { preserveInput: true, hydrateProjection: false, freshSource: true, ...(previous ? { stageRef: previous.ref } : {}) });
    this.collectionCandidates.set(stageKey, { turnId: candidateBinding.turnId, ref: String(projected.candidateRef), inputRef: set.ref });
    projected.scope = { ...args }; projected.filter = args.filter ?? {}; projected.collectionRef = read.collectionRef;
    const collectionScope = { ...read.scope, sourceComplete: read.coverage.sourceComplete };
    projected.collectionScope = collectionScope;
    checkCandidateResponse(projected, args, findToolDefinition('query_user_collections').inputSchema, collectionScope);
    return projected;
  }
  public async queryCollections(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    const bounds = args.air_date as DateBounds; const extras = args.extra_subject_ids as number[];
    const matches: ReturnType<typeof collectionMatch>[] = []; const seen = new Set<number>();
    let total: number | undefined; let scannedCount = 0; let pagesRead = 0; let unknownDateCount = 0;
    let excludedNsfwCount = 0; let unknownNsfwCount = 0;
    let stopReason: 'exhausted' | 'date_boundary' = 'exhausted';
    const self = args.username === '-'; const account = self ? await this.deps.checkedAccount(signal) : null;
    const finish = (): ObjectValue => {
      const direction = args.sort === 'date_asc' ? 1 : -1;
      matches.sort((a, b) => direction * (a.date ?? '').localeCompare(b.date ?? '') || a.subjectId - b.subjectId);
      return {
        schemaVersion: 1, kind: 'collectionQuery', data: matches, matchedCount: matches.length, scope: { ...args },
        coverage: {
          complete: unknownDateCount === 0 && unknownNsfwCount === 0 && excludedNsfwCount === 0, source: context.source, scannedCount, pagesRead, collectionTotal: total ?? 0,
          unknownDateCount, excludedNsfwCount, unknownNsfwCount, stopReason, privateRecords: self ? 'included' : 'public_only'
        },
        missingExtraSubjectIds: extras.filter(id => !matches.some(row => row.subjectId === id)), visibility: self ? 'self' : 'public', readAt: new Date().toISOString()
      };
    };
    // 第三方公开收藏直接走v0；本人完整记录始终保留p1账户身份。
    for (let offset = 0; offset < 10000; offset += 100) {
      signal?.throwIfAborted();
      const query = compact({ subject_type: args.subject_type, type: args.collection_type, limit: 100, offset });
      const raw = account ? await this.deps.transport.account('/p1/collections/subjects', { query: compact({ subjectType: args.subject_type, type: args.collection_type, limit: 100, offset }), expectedAccountId: account.id }, signal)
        : await this.deps.readResource(`/v0/users/${encodeURIComponent(String(args.username))}/collections`, { query }, context, signal);
      const page = pageOf(raw, 100, offset);
      if (total !== undefined && total !== page.total || page.total > 10000) throw new AppError('INCOMPLETE_DATA', '收藏范围查询总数改变或超过完整读取上限。');
      total = page.total; pagesRead++;
      for (const value of page.data) {
        const row = obj(value); const interest = account || context.account ? obj(row.interest, '收藏状态') : row;
        const subjectValue = account || context.account ? row : obj(row.subject);
        const subject = subjectSummary({ ...canonicalSubject(subjectValue), tags: undefined });
        if (typeof interest.type !== 'number') throw new AppError('INVALID_RESPONSE', '收藏状态必须是整数，不能转换字符串状态。');
        const status = interest.type; const subjectId = row.subject_id ?? subject.id;
        if (seen.has(subject.id) || subjectId !== subject.id || subject.subjectType !== args.subject_type || ![1, 2, 3, 4, 5].includes(status)
          || args.collection_type !== undefined && status !== args.collection_type || !subject.name.trim()) throw new AppError('INCOMPLETE_DATA', '收藏范围查询出现重复、异对象或不符合状态筛选的记录。');
        if (!self && (row.private !== undefined && row.private !== false || interest.private !== undefined && interest.private !== false)) throw new AppError('PRIVATE_SCOPE', '公开收藏查询不得包含私密或非法可见性记录。');
        seen.add(subject.id); scannedCount++;
        const date = fullDate(subject.date); const explicit = extras.includes(subject.id);
        if (!explicit && date === null) { unknownDateCount++; continue; }
        if (!explicit && date !== null && !dateMatches(date, bounds)) continue;
        // 先排除本次日期范围之外的记录；不为无关R18条目触发权限检查。
        if (subject.nsfw === true && (!context.account || !await this.deps.allowNsfw(context, signal))) { excludedNsfwCount++; continue; }
        if (subject.nsfw === null) { unknownNsfwCount++; continue; }
        if (explicit || date !== null && dateMatches(date, bounds)) matches.push(collectionMatch(subject, status, interest.rate, explicit));
      }
      if (scannedCount === total) { if (account) await this.deps.assertAccount(account.id, signal); return finish(); }
    }
    throw new AppError('INCOMPLETE_DATA', '收藏范围查询未完整读取，不能返回部分成功。');
  }

  /** 读取预算：超过宿主 deadline 后候选工作让出，避免单次调用无限占用。 */
  runWithinBudget<T>(deadline: number, run: () => T): T { return this.candidateWork.run(deadline, run); }
  get detailEpoch(): number { return this.nativeCandidateDetailEpoch; }

  /** 整个连接收尾：候选集合、收藏快照与两种来源阶段都必须释放。 */
  close(): void {
    this.candidates.close();
    this.collections.clear();
    this.collectionCandidates.clear();
    this.sourceCandidateStages.clear();
  }

  /** 单个读取轮次收尾：只清本轮引用，别轮证据保留。 */
  endTurn(turnId: string): void {
    this.clearCandidateDetails(turnId);
    this.candidates.endReadContext(turnId);
    this.collections.clearReadContext(turnId);
    for (const [key, value] of this.collectionCandidates) if (value.turnId === turnId) this.collectionCandidates.delete(key);
    for (const [key, value] of this.sourceCandidateStages) if (value.turnId === turnId) this.sourceCandidateStages.delete(key);
  }
}
