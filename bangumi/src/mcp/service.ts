import { ResourceCache } from './tools/resource/lib/cache.js';
import { stripResourceRef, cachedResourceSelection, type CachedResource, type CachedRange, type CachedResourceSelection } from './contract/resource/resource-contract.js';
import { projectModelResult } from './bridge/model-projection.js';
import { assertResourceFields } from './contract/resource/resource-policy.js';
import { completeSubjectPageResource, completeSubjectResource } from './contract/subject/subject-output.js';
import { completeResourceResult } from './contract/resource/resource-output.js';
import { AppError, SubmissionError, safeError, diagnosedError } from '../support/errors.js';
import { createErrorDiagnostic } from '../support/error-diagnostic.js';
import { findToolDefinition, validateToolArguments } from './catalog/catalog.js';
import type { McpRequestOptions, McpTransport, McpReadScope } from './upstream/transport.js';
import { preparedBaseline } from './contract/prepared.js';
import { subjectDetails, subjectSummary, subjectPage, browseSourceWindow, browseSubjectPage, collectionPage, indexSubjectPage, checkOutput, checkSubjectResponse, type SubjectInclude } from './contract/subject/subject-output.js';
import { resourceResult, checkResourceResponse, entitySummary, episodeCollectionStatus } from './contract/resource/resource-output.js';
import { SubmissionTracker, checkSubmission } from './contract/write/submission.js';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { isWatchedUntil, watchedUntilIds } from './contract/read/episode-progress.js';
import { CommunityReader } from './tools/community/lib/community-service.js';
import { isCommunityTool } from './tools/community/lib/community-schemas.js';
import { checkCommunityResponse } from './tools/community/lib/community-output.js';
import { anonymousContext, unverifiedContext, type AccessContext } from './contract/access-context.js';
import { accountRead, normalizeSubject } from './contract/read/account-read.js';
import { collectionMatch, dateMatches, fullDate, type DateBounds } from './contract/read/collection-query.js';
import { CollectionQueryInputState } from './contract/read/collection-query-input.js';
import { batchScope, batchPreparation, type McpBatchScope } from './contract/batch-context.js';
import { PersonCharactersQuery } from './contract/person/person-characters.js';
import { PersonCandidates, type PersonCandidatePage } from './contract/candidate/person-candidates.js';
import { resourceOutputSchema } from './contract/resource/resource-schemas.js';
import { compileSubjectSearch, applySearchPlan, requireBrowseCoverage } from './catalog/search-capabilities.js';
import { planRead } from './tools/read/lib/read-routing.js';
import type { McpReadContext } from './contract/read/read-context.js';
import { executeReadRecovery, clearReadRecoveryScope } from './contract/read/read-recovery.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { CandidateStore, candidateRow, candidateSourceRef, mergeCandidateFacts, mergeCandidateSources, type CandidateBinding } from './contract/candidate/candidate-store.js';
import { CandidateQuery, evaluateCandidateFacts } from './contract/candidate/candidate-query.js';
import { CandidateReaders, candidateSubjectForm } from './tools/candidate/lib/candidate-readers.js';
import { durationFacts, normalizeCandidateDate } from './contract/subject/subject-facts.js';
import { RelationQuery, type RelationReadPage } from './tools/relation/lib/relation-query.js';
import type { RelationQueryArgs, CandidateLineageResponse } from './contract/relation/relation-contract.js';
import { candidatePresentationSet } from './tools/candidate/lib/candidate-presentation.js';
import { prepareCandidateOutput } from './tools/candidate/lib/candidate-output.js';
import { effectiveCandidateOutputArgs, type CandidateOutputArgs } from './contract/candidate/candidate-output-contract.js';
import {
  CANDIDATE_FIELDS, PERSONAL_CANDIDATE_FIELDS, checkCandidateResponse, type CandidateSeed, type CandidateSource,
  type CandidateQueryArgs, type CandidateRow, type CandidateField, type CandidateFactPatch, type CandidateSourceReadState
} from './contract/candidate/candidate-contract.js';
import {
  CollectionReader, type CollectionReadBinding, type CollectionSourceRow, type CollectionSourceScope,
  type CollectionIndexInfo, type CollectionLookup
} from './tools/read/lib/collection-reader.js';
import type { McpWriteGuard } from './contract/write-guard.js';
import { obj, positive, compact, type ObjectValue } from './contract/value.js';
import { createWriteSubmission, type WriteSubmission } from './tools/write/lib/service-write.js';
import { createReadDispatch, type ReadDispatch } from './tools/read/lib/dispatch.js';
import { EXECUTORS } from './tools/index.js';
import type { ToolContext } from './tools/tool-kit.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated, canonicalSubject, checkedUncollectedSubject } from './tools/subject/lib/canonical.js';
import { createAccountReads, type AccountReads } from './tools/read/lib/account.js';
import { CandidateFunnel } from './tools/candidate/lib/funnel.js';
import { page, relationPage } from './tools/read/lib/pages.js';
export type { McpWriteGuard };
type CandidateDetailCapture = {
  allowAccount: boolean; binding: CandidateBinding; context: AccessContext;
  raw?: ObjectValue; source?: AccessContext['source']; accountId?: number | null
};
function stableCandidateKey(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableCandidateKey);
  if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stableCandidateKey(item)]));
  return value;
}
function candidateFactVersion(row: CandidateRow): string {
  return createHash('sha256').update(JSON.stringify(stableCandidateKey({ facts: row.facts, fieldStates: row.fieldStates,
    excludesCollectionTypes: row.excludesCollectionTypes, requiresNsfw: row.requiresNsfw }))).digest('hex');
}
/** 公共读取独立于登录；本人/写入绑定账户，NSFW仅在需要时核实。 */
export class BangumiMcpService {
  
  
  private readonly collectionQueryInputs = new CollectionQueryInputState();
  
  
  
  private readonly cache = new ResourceCache();
  private readonly funnel: CandidateFunnel;
  private readonly captures = new AsyncLocalStorage<{ path: string; raw: unknown; args: unknown; source: string }[]>();
  private readonly transport: McpTransport;
  private readonly operationCacheEpoch = new AsyncLocalStorage<{epoch:number}>();
  private currentViewer: AccessContext | undefined;
  
  private readonly community: CommunityReader;
  private readonly personCharacters: PersonCharactersQuery;
  private readonly personCandidates: PersonCandidates;
  private readonly relations: RelationQuery;
  private readonly writeSubmission: WriteSubmission;
  private readonly readDispatch: ReadDispatch;
  private readonly toolContext: ToolContext;
  private readonly accountReads: AccountReads;
  private readonly relationRun = new AsyncLocalStorage<{ context: AccessContext; binding: CandidateBinding }>();
  private readonly relationCapture = new AsyncLocalStorage<{ raw?: unknown[]; allowAccount: boolean }>();
  private readonly relationSources = new Map<string, { turnId: string; raw: unknown[]; context: AccessContext }>();
  private readonly readTurns = new Set<string>();
  private readonly readContexts = new AsyncLocalStorage<McpReadContext>();
  
  private batchContext: { id: string; phase: McpBatchScope['phase']; context: AccessContext; usedNsfw: boolean } | undefined;
  constructor(transport: McpTransport) {
    // 公共、账户、社区以及固定账户连接都保留完整实际响应，不记录认证头/Cookie。
    const captured = <T>(source: string, path: string, args: unknown, value: T): T => {
      this.captures.getStore()?.push({ source, path, args, raw: structuredClone(value) });
      return value;
    };
    this.transport = new Proxy(transport, {
get: (target, key) => {
        const member = Reflect.get(target, key, target);
        if (['public', 'account', 'community', 'webCollections'].includes(String(key))) return async (...args: unknown[]) => captured(String(key), String(args[0]), args[1], await member.apply(target, args));
        if (key === 'bindReadScope') return typeof member !== 'function' ? undefined : async (...args: unknown[]) => {
          const scope = await member.apply(target, args);
          return { ...scope, account: async (path: string, options: unknown) => captured('account', path, options, await scope.account(path, options)) };
        };
        return typeof member === 'function' ? member.bind(target) : member;
      }
});
    transport = this.transport;
    this.community = new CommunityReader(transport);
    this.personCharacters = new PersonCharactersQuery(transport);
    // 候选漏斗自己持有候选集合、收藏快照与两种来源阶段；这里只注入它能用的读取与权限能力。
    this.funnel = new CandidateFunnel({
      transport: this.transport,
      cache: this.cache,
      assertAccount: (accountId, signal) => this.assertAccount(accountId, signal),
      checkedAccount: signal => this.checkedAccount(signal),
      readResource: (path, options, context, signal) => this.readResource(path, options, context, signal),
      nsfw: (context, signal, fresh) => this.nsfw(context, signal, fresh),
      allowNsfw: (context, signal) => this.allowNsfw(context, signal),
      hasNsfw: value => this.hasNsfw(value),
      gateNsfw: (value, context, signal) => this.gateNsfw(value, context, signal),
      callScoped: (name, argumentsValue, signal, guard, batch) => this.callScoped(name, argumentsValue, signal, guard, batch),
      dispatch: (name, argumentsValue, context, signal, guard) => this.dispatch(name, argumentsValue, context, signal, guard),
      relations: () => this.relations,
      personCandidates: () => this.personCandidates,
      relationSources: this.relationSources,
      relationRun: this.relationRun,
      relationCapture: this.relationCapture,
      readContexts: this.readContexts,

    });
    this.personCandidates = new PersonCandidates(this.funnel.candidates, {
      shouldYield: () => this.candidateShouldYield(),
      readPage: async (args, context, signal) => {
        const raw = obj(await this.personCharacterPage(args, context, signal, true));
        const normalized = resourceResult('get_person_characters', raw, args);
        checkResourceResponse('get_person_characters', normalized, args, resourceOutputSchema('get_person_characters')!);
        return raw as PersonCandidatePage;
      },
    });
    this.relations = new RelationQuery(this.funnel.candidates, {
      shouldYield: () => this.candidateShouldYield(),
      readRelations: (parentId, offset, limit, signal) => this.readCandidateRelations(parentId, offset, limit, signal),
      loadFacts: (row, fields, include, signal, args) => {
        const run = this.relationRun.getStore();
        if (!run) throw new AppError('INTERNAL_ERROR', '关联候选缺少宿主读取上下文。');
        return this.loadCandidateFacts(row, fields, include, run.context, run.binding, signal, args ?? {});
      },
      lookupCollection: (ref, rows) => {
        const run = this.relationRun.getStore();
        if (!run) throw new AppError('INTERNAL_ERROR', '关联候选缺少宿主读取上下文。');
        const lookups = this.funnel.collections.lookup(ref, rows.map(row => row.id), this.collectionBinding(run.context, ref));
        return rows.map((row, index) => {
          const lookup = lookups[index]!;
          return row.facts.subjectType === lookup.scope.subject_type
            ? { id: row.id, facts: lookup.personalFacts, fieldStates: lookup.fieldStates, excludesCollectionTypes: lookup.excludesCollectionTypes }
            : { id: row.id, facts: {} };
        });
      },
    });
    // 写入投递只拿到它真正需要的账户读取能力；授权、冻结与回读仍在写入边界。
    this.writeSubmission = createWriteSubmission({
      transport: this.transport,
      assertAccount: (accountId, signal) => this.assertAccount(accountId, signal),
      allAccount: (path, accountId, query, signal) => this.allAccount(path, accountId, query, signal),
      myCollection: (subjectId, accountId, signal) => this.myCollection(subjectId, accountId, signal),
      privateEpisode: (episodeId, accountId, signal) => this.privateEpisode(episodeId, accountId, signal),
      allPrivateEpisodes: (subjectId, accountId, signal) => this.allPrivateEpisodes(subjectId, accountId, signal),
      ownedIndex: (indexId, accountId, signal) => this.ownedIndex(indexId, accountId, signal),
      related: (indexId, subjectId, accountId, signal) => this.related(indexId, subjectId, accountId, signal),
      toolContext: () => this.toolContext,
    });
    // 只读分派只拿到「工具名 → 上游读取」需要的成员；身份、NSFW 与缓存仍在 operation / scope 里。
    this.toolContext = {
      transport: this.transport,
      candidates: this.funnel.candidates,
      community: this.community,
      relations: this.relations,
      personCandidates: this.personCandidates,
      relationCapture: this.relationCapture,

      write: (name, args, guard, signal) => this.write(name, args, guard, signal),
      assertAccount: (accountId, signal) => this.assertAccount(accountId, signal),
      allAccount: (path, accountId, query, signal) => this.allAccount(path, accountId, query, signal),
      allPrivateEpisodes: (subjectId, accountId, signal) => this.allPrivateEpisodes(subjectId, accountId, signal),
      candidateBinding: (context, ref) => this.candidateBinding(context, ref),
      candidateOwner: () => this.candidateOwner(),
      candidateReads: (context, binding, username) => this.candidateReads(context, binding, username),
      checkedAccount: signal => this.checkedAccount(signal),
      expandCandidates: (args, context, signal) => this.expandCandidates(args, context, signal),
      hasNsfw: value => this.hasNsfw(value),
      myCollection: (subjectId, accountId, signal) => this.myCollection(subjectId, accountId, signal),
      myEntityCollection: (entity, entityId, accountId, signal) => this.myEntityCollection(entity, entityId, accountId, signal),
      myIndex: (indexId, accountId, signal) => this.myIndex(indexId, accountId, signal),
      ownedIndex: (indexId, accountId, signal) => this.ownedIndex(indexId, accountId, signal),
      related: (indexId, subjectId, accountId, signal) => this.related(indexId, subjectId, accountId, signal),
      nsfw: (context, signal, fresh) => this.nsfw(context, signal, fresh),
      page: (value, limit, offset) => this.page(value, limit, offset),
      personCharacterPage: (args, context, signal, candidateMode) => this.personCharacterPage(args, context, signal, candidateMode),
      privateEpisode: (episodeId, accountId, signal) => this.privateEpisode(episodeId, accountId, signal),
      queryCollectionCandidates: (args, context, signal) => this.queryCollectionCandidates(args, context, signal),
      queryCollections: (args, context, signal) => this.queryCollections(args, context, signal),
      readResource: (path, options, context, signal) => this.readResource(path, options, context, signal),
      refineCandidates: (args, context, signal) => this.refineCandidates(args, context, signal),
      relationPage: (value, limit, offset) => this.relationPage(value, limit, offset),
      searchPage: (name, args, body, context, signal) => this.searchPage(name, args, body, context, signal),
      selfUser: (username, signal) => this.selfUser(username, signal),
      dispatch: (name, argumentsValue, context, signal) => this.dispatch(name, argumentsValue, context, signal),
    };
    this.readDispatch = createReadDispatch(this.toolContext);
    // 账户读取只持有传输通道与分页校验；缓存、NSFW 与读取轮次仍由服务持有。
    this.accountReads = createAccountReads({
      transport: this.transport,
      page: (value, limit, offset) => this.page(value, limit, offset),
    });
  }
  close(): Promise<void> {
    this.collectionQueryInputs.clear();
    this.clearCandidateDetails(); this.cache.invalidate();
    this.funnel.close();
    this.relations.close(); this.relationSources.clear();
    this.community.clear(); this.personCharacters.clear();
    for (const turnId of this.readTurns) this.endReadContext(turnId);
    return this.transport.close();
  }
  endReadContext(turnId: string): void {
    this.collectionQueryInputs.clear(turnId);
    this.cache.invalidate(turnId);
    this.funnel.endTurn(turnId);
    this.relations.endReadContext(turnId);
    this.personCandidates.endReadContext(turnId);
    for (const [key, value] of this.relationSources) if (value.turnId === turnId) this.relationSources.delete(key);
    clearReadRecoveryScope(turnId); this.transport.clearReadContext?.(turnId); this.readTurns.delete(turnId);
  }
  private candidateBinding(context: AccessContext, ref?: string): CandidateBinding {
    return this.funnel.candidateBinding(context, ref);
  }
  private collectionBinding(context: AccessContext, ref?: string): CollectionReadBinding {
    return this.funnel.collectionBinding(context, ref);
  }
  private candidateSeed(value: ObjectValue, personal?: ObjectValue): CandidateSeed {
    return this.funnel.candidateSeed(value, personal);
  }
  private candidateOwner(): string {
    return this.funnel.candidateOwner();
  }
  private candidateShouldYield(): boolean {
    return this.funnel.candidateShouldYield();
  }
  private clearCandidateDetails(turnId?: string): void {
    return this.funnel.clearCandidateDetails(turnId);
  }
  private candidateDetailKey(context: AccessContext, binding: CandidateBinding, id: number): string | undefined {
    return this.funnel.candidateDetailKey(context, binding, id);
  }
  private cacheCandidateDetails(value: ObjectValue, context: AccessContext, binding: CandidateBinding, id: number, scopeContext: AccessContext): void {
    return this.funnel.cacheCandidateDetails(value, context, binding, id, scopeContext);
  }
  private candidateReads(context: AccessContext, binding: CandidateBinding, username = '-'): CandidateReaders {
    return this.funnel.candidateReads(context, binding, username);
  }
  private async executeCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal, options?: { processIds?: number[]; preserveInput?: boolean; filterAlreadyApplied?: boolean; hydrateProjection?: boolean; freshSource?: boolean; stageRef?: string }): Promise<ObjectValue> {
    return this.funnel.executeCandidates(args, context, signal, options);
  }
  private collectionIndexSource(index: CollectionIndexInfo, binding: CollectionReadBinding): CandidateSource {
    return this.funnel.collectionIndexSource(index, binding);
  }
  private collectionLookupPatch(row: CandidateRow, fields: readonly CandidateField[], lookup: CollectionLookup): CandidateFactPatch {
    return this.funnel.collectionLookupPatch(row, fields, lookup);
  }
  private async loadCandidateFacts(row: CandidateRow, fields: CandidateField[], include: string[], context: AccessContext,
    binding: CandidateBinding, activeSignal: AbortSignal | undefined, args: CandidateQueryArgs): Promise<CandidateFactPatch> {
    return this.funnel.loadCandidateFacts(row, fields, include, context, binding, activeSignal, args);
  }
  private async expandCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<unknown> {
    return this.funnel.expandCandidates(args, context, signal);
  }
  private async readCandidateRelations(parentId: number, offset: number, limit: number, signal?: AbortSignal): Promise<RelationReadPage> {
    return this.funnel.readCandidateRelations(parentId, offset, limit, signal);
  }
  private async refineCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    return this.funnel.refineCandidates(args, context, signal);
  }
  private updateSourceInput(ref: string, binding: CandidateBinding, seeds: CandidateSeed[], sources: CandidateSource[], sort?: unknown) {
    return this.funnel.updateSourceInput(ref, binding, seeds, sources, sort);
  }
  private async recallCandidates(name: string, result: ObjectValue, args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    return this.funnel.recallCandidates(name, result, args, context, signal);
  }
  private async readCollectionWindow(scope: CollectionSourceScope, context: AccessContext, offset: number, limit: number, signal?: AbortSignal): Promise<unknown> {
    return this.funnel.readCollectionWindow(scope, context, offset, limit, signal);
  }
  private async queryCollectionCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    return this.funnel.queryCollectionCandidates(args, context, signal);
  }
  private async queryCollections(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    return this.funnel.queryCollections(args, context, signal);
  }
  private async identity(signal?: AbortSignal): Promise<AccessContext> {
    if (this.transport.identity) return this.transport.identity(signal);
    // 兼容离线/嵌入客户端；生产传输不会在身份核实中读取NSFW设置。
    if (this.transport.preflight) return this.transport.preflight(signal);
    const account = await this.checkedAccount(signal);
    return { ...anonymousContext(), mode: 'account', account, source: 'p1', nsfwApplied: false };
  }
  private async nsfw(context: AccessContext, signal?: AbortSignal, fresh = false): Promise<void> {
    if (!context.account) return;
    const checked = this.transport.ensureNsfw
      ? await this.transport.ensureNsfw(context, signal, this.batchContext ? `batch:${this.batchContext.id}` : undefined, { fresh })
      : this.transport.preflight ? await this.transport.preflight(signal) : context;
    if (checked.account?.id !== context.account.id) throw new AppError('ACCOUNT_CHANGED', '权限核实时账户改变。');
    context.nsfw = structuredClone(checked.nsfw); context.nsfwApplied = checked.nsfwApplied;
    if (this.batchContext) {
      this.batchContext.context.nsfw = structuredClone(context.nsfw);
      this.batchContext.context.nsfwApplied = context.nsfwApplied;
    }
  }
  private hasNsfw(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.some(row => this.hasNsfw(row));
    const row = value as ObjectValue;
    return row.nsfw === true || Object.values(row).some(field => this.hasNsfw(field));
  }
  private async allowNsfw(context: AccessContext, signal?: AbortSignal): Promise<boolean> {
    if (context.nsfw.state === 'not_checked') await this.nsfw(context, signal);
    const allowed = context.nsfw.allowed === true && context.nsfw.preference !== false;
    if (allowed && this.batchContext) this.batchContext.usedNsfw = true;
    return allowed;
  }
  private async gateNsfw(value: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    if (!this.hasNsfw(value)) return value;
    if (context.account && await this.allowNsfw(context, signal)) return value;
    if (Array.isArray(value.data)) {
      const rows = value.data as unknown[]; const data = rows.filter(row => !this.hasNsfw(row));
      const more = Boolean(value.sourceHasMore ?? (typeof value.total === 'number' && Number(value.offset ?? 0) + rows.length < value.total));
      return {
        ...value, data, total: null, totalKind: 'unknown', excludedNsfwCount: rows.length - data.length,
        sourceNextOffset: more ? value.sourceNextOffset ?? (Number(value.offset ?? 0) + Number(value.limit ?? rows.length)) : null,
        sourceHasMore: more
      };
    }
    throw new AppError(context.nsfw.state === 'unknown' ? 'NSFW_PERMISSION_UNKNOWN' : 'NSFW_UNAVAILABLE',
      '此对象需要NSFW可见范围，本次未取得可用权限；可跳过并继续其他对象。', context);
  }
  private async checkedAccount(signal?: AbortSignal): Promise<{ id: number; username: string }> {
    return this.accountReads.checkedAccount(signal);
  }
  private assertAccount(accountId: number, signal?: AbortSignal): Promise<void> {
    return this.accountReads.assertAccount(accountId, signal);
  }
  private selfUser(username: string, signal?: AbortSignal): Promise<{ id: number; username: string } | null> {
    return this.accountReads.selfUser(username, signal);
  }
  private allAccount(path: string, accountId: number, query: ObjectValue = {}, signal?: AbortSignal): Promise<unknown[]> {
    return this.accountReads.allAccount(path, accountId, query, signal);
  }
  private myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null> {
    return this.accountReads.myCollection(subjectId, accountId, signal);
  }
  private myEntityCollection(entity: 'characters' | 'persons', entityId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null> {
    return this.accountReads.myEntityCollection(entity, entityId, accountId, signal);
  }
  private myIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
    return this.accountReads.myIndex(indexId, accountId, signal);
  }
  private ownedIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
    return this.accountReads.ownedIndex(indexId, accountId, signal);
  }
  private related(indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
    return this.accountReads.related(indexId, subjectId, accountId, signal);
  }
  private privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
    return this.accountReads.privateEpisode(episodeId, accountId, signal);
  }
  private allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]> {
    return this.accountReads.allPrivateEpisodes(subjectId, accountId, signal);
  }
  private readResource(path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown> {
    return this.accountReads.readResource(path, options, context, signal);
  }
  private publicNullable(path: string, signal?: AbortSignal): Promise<unknown> {
    return this.accountReads.publicNullable(path, signal);
  }

  private relationPage(value: unknown, limit: number, offset: number): ObjectValue {
    return relationPage(value, limit, offset);
  }
  private page(value: unknown, limit: number, offset: number): ObjectValue & { data: unknown[]; total: number } {
    return page(value, limit, offset);
  }
  /** 搜索接口每次最多20条；补齐工具请求范围，不放宽双端分页契约。 */
  
  private async personCharacterPage(args: ObjectValue, context: AccessContext, signal?: AbortSignal, candidateMode = false): Promise<unknown> {
    if (context.account && this.transport.bindReadScope) {
      const scope = await this.transport.bindReadScope(context, signal);
      try {
        return await this.personCharacters.call(args, context, signal, {
          scopeKey: scope.key, readAccount: scope.account, verifyScope: scope.verify, candidateMode,
          resolveNsfw: () => this.allowNsfw(context, signal),
        });
      } finally { await scope.close(); }
    }
    // 离线/嵌入客户端仍核对当前账户和权限；生产 transport 总是使用独立的会话绑定。
    const verifyScope = async (): Promise<void> => {
      if (context.account) await this.assertAccount(context.account.id, signal);
    };
    return this.personCharacters.call(args, context, signal, {
      scopeKey: JSON.stringify([context.account, this.readContexts.getStore()?.turnId ?? 'embedded']), verifyScope, candidateMode,
      resolveNsfw: () => this.allowNsfw(context, signal),
      readAccount: (path, options) => this.transport.account(path, {
        ...options,
        ...(context.account ? { expectedAccountId: context.account.id } : {})
      }, signal),
    });
  }
  private async searchPage(name: 'search_subjects' | 'search_characters' | 'search_persons', args: ObjectValue, body: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
    const limit = Number(args.limit); const offset = Number(args.offset);
    const data: unknown[] = []; const seen = new Set<number>(); let total: number | undefined;
    let sourceOffset = offset; let sourceHasMore = true;
    const kind = name === 'search_characters' ? 'character' : 'person';
    const entitySchema = name === 'search_subjects' ? undefined : {
      type: 'array', maxItems: 20, items: { $ref: `#/$defs/${kind === 'character' ? 'CharacterSummary' : 'PersonSummary'}` },
      $defs: findToolDefinition(name).outputSchema!.$defs,
    };
    const plan = name === 'search_subjects' ? compileSubjectSearch(body, context) : undefined;
    if (plan) applySearchPlan(context, plan);
    for (let batch = 0; batch < Math.ceil(limit / 20); batch++) {
      signal?.throwIfAborted();
      const batchLimit = Math.min(20, limit - data.length); const batchOffset = sourceOffset;
      const options = { method: 'POST', query: { limit: batchLimit, offset: batchOffset }, body: plan?.body ?? body };
      const raw = plan ? plan.source === 'p1'
        ? await this.transport.account('/p1/search/subjects', { ...options, expectedAccountId: context.account!.id }, signal)
        : await this.transport.public('/v0/search/subjects', options, signal)
        : await this.readResource(`/v0/search/${name.slice('search_'.length)}`, options, context, signal);
      const payload = obj(raw);
      if (!Array.isArray(payload.data) || payload.data.length > batchLimit || typeof payload.total !== 'number'
        || !Number.isSafeInteger(payload.total) || payload.total < 0
        || payload.limit !== undefined && payload.limit !== batchLimit || payload.offset !== undefined && payload.offset !== batchOffset) {
        throw new AppError('INVALID_RESPONSE', '搜索分页身份、页长或估计总数不合法。');
      }
      const page = {
        ...payload, data: payload.data as unknown[], total: payload.total, limit: batchLimit, offset: batchOffset,
        totalKind: 'estimated', sourceHasMore: payload.data.length > 0,
        sourceNextOffset: payload.data.length > 0 ? batchOffset + batchLimit : null
      };
      if (plan?.source === 'p1') page.data = page.data.map(normalizeSubject);
      signal?.throwIfAborted();
      total = page.total;
      // 每页先核对对应实体及固定输出契约，异常页不能推动下一次读取。
      const pageArgs = { ...args, limit: batchLimit, offset: batchOffset };
      if (name === 'search_subjects') subjectPage(page, pageArgs);
      // 内部补页offset可以超过模型参数上限；这里只校验实体，最终合并结果仍完整校验原始scope。
      else checkOutput(entitySchema!, page.data.map(raw => entitySummary(raw, kind)));
      for (const raw of page.data) {
        const id = positive(obj(raw).id);
        if (seen.has(id)) throw new AppError('INCOMPLETE_DATA', '搜索分页记录重复。');
        seen.add(id); data.push(raw);
      }
      sourceOffset += batchLimit; sourceHasMore = page.sourceHasMore;
      if (data.length === limit || page.data.length < batchLimit) break;
    }
    return {
      data, total: total ?? 0, limit, offset, totalKind: 'estimated', sourceHasMore,
      sourceNextOffset: sourceHasMore ? sourceOffset : null
    };
  }
  
  
  
  
  
  
  
  
  
  async call(name: string, argumentsValue: unknown, signal?: AbortSignal, guard?: McpWriteGuard, batch?: McpBatchScope, readContext?: McpReadContext): Promise<unknown> {
    const args = validateToolArguments(name, argumentsValue);
    if(findToolDefinition(name).effect==='read'&&signal?.aborted)throw new AppError('CANCELLED','缓存与API读取已取消。');
    if (name === 'read_cached_resource') return this.readCachedFields(args, readContext?.turnId ?? this.candidateOwner(),signal);
    if (readContext) this.readTurns.add(readContext.turnId);
    const startedEpoch = this.cache.epoch;
    const deadline = performance.now() + 45_000;
    const operation = () => ['refine_subject_candidates', 'expand_subject_relations', 'continue_subject_query'].includes(name) || args.result_mode === 'candidates'
      ? this.funnel.runWithinBudget(deadline, () => this.callScoped(name, args, signal, guard, batch)) : this.callScoped(name, args, signal, guard, batch);
    const publicOperation = async (): Promise<unknown> => {
      try {
        this.collectionQueryInputs.validate(name, args, this.candidateOwner());
        const capture: { path: string; raw: unknown; args: unknown; source: string }[] = [];
        const cacheEpoch={epoch:startedEpoch};
        const value = await this.operationCacheEpoch.run(cacheEpoch,()=>this.captures.run(capture, operation));
        const effect=findToolDefinition(name).effect;
        if (effect==='read' && (signal?.aborted || this.cache.isStale(startedEpoch))) throw new AppError('RESOURCE_EXPIRED', '读取完成时轮次缓存已失效，未重新填入迟到资源。');
        const normalized = obj(stripResourceRef(value));
        // 已确认写回执必须保留；轮次结束/取消仅阻止重新填入展示缓存。
        if(effect==='write'&&(signal?.aborted||this.cache.isStale(cacheEpoch.epoch)))return normalized;
        const accessContext = normalized.accessContext as AccessContext;
        const completeValue=this.cache.fullOf(value as ObjectValue);
        let cachedValue = completeValue ?? normalized;
        let fieldStates: ObjectValue = completeValue?.resourceFieldStates as ObjectValue ?? {};
        const targetPath = name === 'get_subject_details' ? `subjects/${args.subject_id}`
          : name === 'get_character_details' ? `characters/${args.character_id}` : name === 'get_person_details' ? `persons/${args.person_id}`
            : name === 'get_episode_details' ? `episodes/${args.episode_id}` : name === 'get_index' ? `${args.own === true ? 'indexes' : 'indices'}/${args.index_id}`
              : name === 'get_user_info' ? `users/${encodeURIComponent(String(args.username === '-' ? accessContext.account?.username : args.username))}`
                : /_revision$/.test(name) ? `revisions/${name.split('_')[1] === 'person' ? 'persons' : `${name.split('_')[1]}s`}/${args.revision_id}` : undefined;
        const mainRaw = targetPath ? capture.findLast(row => row.path === `/v0/${targetPath}` || row.path === `/p1/${targetPath}`)?.raw : undefined;
        if (!completeValue && name === 'get_subject_details' && mainRaw) {
          const complete = completeSubjectResource(mainRaw, Number(args.subject_id));
          cachedValue = { ...complete.value, accessContext };
          fieldStates = complete.fieldStates;
        }
        else if (!completeValue && resourceOutputSchema(name) && findToolDefinition(name).effect === 'read' && mainRaw) {
          const complete = completeResourceResult(name, mainRaw, args, normalized);
          cachedValue = { ...complete.value, accessContext };
          fieldStates = complete.fieldStates;
        }
        const continuedPage = cachedValue.kind === 'candidate_continuation' && obj(cachedValue.result).kind === 'candidate_page';
        let candidateValue = continuedPage ? obj(cachedValue.result) : cachedValue;
        if (candidateValue.kind === 'candidate_page' && typeof candidateValue.resultRef === 'string') {
          const set = this.funnel.candidates.get(candidateValue.resultRef, this.candidateBinding(accessContext, candidateValue.resultRef));
          const pageIds = new Set((Array.isArray(candidateValue.data) ? candidateValue.data as ObjectValue[] : []).map(row => Number(row.id)));
          candidateValue = { ...candidateValue, data: set.rows.filter(row => pageIds.has(row.id)).map(row => {
              const key = this.candidateDetailKey(accessContext, set.binding, row.id), detail = key ? this.cache.getRaw(key) : undefined;
              const extra = detail ? completeSubjectResource(detail.raw, row.id).value : {};
              return { ...extra, ...row.facts, id: row.id, fieldStates: row.fieldStates };
            }) };
          cachedValue = continuedPage ? { ...cachedValue, result: candidateValue } : candidateValue;
        }
        if (['candidate_output', 'candidate_output_page'].includes(String(cachedValue.kind)) && typeof cachedValue.candidateRef === 'string') {
          const set = this.funnel.candidates.get(cachedValue.candidateRef, this.candidateBinding(accessContext, cachedValue.candidateRef));
          cachedValue = { ...cachedValue, resourceCandidateVersions: set.rows.map(row => ({ id: row.id, version: candidateFactVersion(row) })) };
        }
        const isSubjectList = ['search_subjects','browse_subjects','get_user_collections','query_user_collections','get_index_subjects',
          'get_subject_relations','get_character_subjects','get_person_subjects','get_daily_broadcast'].includes(name);
        if(isSubjectList) {
          const relevant = (path:string):boolean => name==='get_daily_broadcast'?path==='/calendar'||path==='/p1/calendar'
            : name==='search_subjects'?/^\/(v0|p1)\/search\/subjects$/.test(path)
            : name==='browse_subjects'?/^\/(v0|p1)\/subjects$/.test(path)
            : name==='get_subject_relations'?new RegExp(`^/(v0|p1)/subjects/${args.subject_id}/subjects$`).test(path)
            : name==='get_character_subjects'?new RegExp(`^/(v0|p1)/characters/${args.character_id}/subjects$`).test(path)
            : name==='get_person_subjects'?new RegExp(`^/(v0|p1)/persons/${args.person_id}/subjects$`).test(path)
            : name==='get_index_subjects'?new RegExp(`^/(?:v0/indices|p1/indexes)/${args.index_id}/(?:subjects|related)$`).test(path)
            : /\/collections(?:\/subjects)?$/.test(path);
          for(const source of capture)if(relevant(source.path))cachedValue=completeSubjectPageResource(source.raw,cachedValue);
        }
        this.observeViewer(accessContext);
        let resourceRef:string;
        try {resourceRef=this.cache.put(name, { ...cachedValue, resourceFieldStates: fieldStates }, capture, this.candidateOwner(), accessContext, this.transport.cachedContextKey?.(accessContext));}
        catch(error){if(effect==='write')return normalized;throw error;}
        this.collectionQueryInputs.remember(name, args, value, this.candidateOwner());
        const stripCacheStates = (raw:unknown):unknown=>{
          if(Array.isArray(raw))return raw.map(stripCacheStates);
          if(!raw||typeof raw!=='object')return raw;
          return Object.fromEntries(Object.entries(obj(raw)).filter(([field])=>field!=='resourceFieldStates').map(([field,item])=>[field,stripCacheStates(item)]));
        };
        const returned = isSubjectList && args.result_mode!=='candidates' ? obj(stripCacheStates(cachedValue)) : normalized;
        return { ...returned, resourceRef };
      }
      catch (error) {
        // 内部读取失败以本次公开工具为边界返回，不能因sourceTool仍是子工具而被客户端改成契约错误。
        if (findToolDefinition(name).effect === 'read' && error instanceof AppError && error.sourceTool && error.sourceTool !== name) {
          const scoped = new AppError(error.code, error.message, error.accessContext);
          Object.defineProperty(scoped, 'sourceTool', { value: name });
          throw scoped;
        }
        throw error;
      }
    };
    const execute = () => executeReadRecovery(name, args, publicOperation, {
      ...(readContext ? { turnId: readContext.turnId } : {}), ...(signal ? { signal } : {}),
      ...(batch ? { maxRetries: 0 } : {}),
    });
    return readContext ? this.readContexts.run(readContext, () => this.transport.withReadContext ? this.transport.withReadContext(readContext, execute) : execute()) : execute();
  }
  private async verifyCachedBinding(cached: CachedResource, signal?: AbortSignal): Promise<void> {
    if (!cached.accessContext.account) return;
    if (this.transport.validateCachedContext) await this.transport.validateCachedContext(cached.accessContext, signal, this.cache.bindingKey(cached.resourceRef));
    else if (this.transport.identity) {
      // 嵌入mock可提供本地identity；生产永远用上面的零HTTP核对。
      const current = await this.transport.identity(signal);
      if (cached.accessContext.nsfwApplied && current.nsfw.state!=='not_checked' && (current.nsfw.allowed !== true || current.nsfw.preference === false)) throw new AppError('NSFW_SCOPE_CHANGED', '缓存的NSFW权限已改变。');
      if (current.account?.id !== cached.accessContext.account.id) {
        this.cache.invalidate();
        throw new AppError('ACCOUNT_CHANGED', '缓存绑定账户已改变。');
      }
    }
  }
  private observeViewer(context: AccessContext): void {
    if (!context.account) return;
    if (this.currentViewer?.account && (this.currentViewer.account.id !== context.account.id
      || this.currentViewer.nsfw.state !== 'not_checked' && context.nsfw.state !== 'not_checked' && !isDeepStrictEqual(this.currentViewer.nsfw, context.nsfw))) {
      this.cache.invalidate();
    }
    const previousNsfw = this.currentViewer?.account?.id === context.account.id && context.nsfw.state === 'not_checked'
      ? this.currentViewer.nsfw : undefined;
    this.currentViewer = structuredClone(context);
    // 只核实身份不会撤销同账户此前已核实的权限快照；新的权限核实时才更新或失效。
    if (previousNsfw) this.currentViewer.nsfw = structuredClone(previousNsfw);
  }
  private cacheScope(ref: string, turnId: string): CachedResource {
    const cached = this.cache.get(ref, turnId);
    if (cached.accessContext.account && this.currentViewer?.account?.id !== cached.accessContext.account.id) throw new AppError('ACCOUNT_CHANGED', '缓存绑定的账户已改变。');
    if (cached.accessContext.nsfwApplied && (!this.currentViewer?.account || this.currentViewer.nsfw.allowed !== true || this.currentViewer.nsfw.preference === false)) throw new AppError('NSFW_SCOPE_CHANGED', '缓存绑定的NSFW权限已改变。');
    return cached;
  }
  async readCachedResource(ref: string, context?: McpReadContext, signal?: AbortSignal, selection?: CachedResourceSelection): Promise<CachedResource> {
    const selected = selection === undefined ? undefined : cachedResourceSelection(selection);
    const read = async () => {
      const turnId = context?.turnId ?? this.candidateOwner(), cached = this.cache.get(ref, turnId);
      try {
        this.cacheScope(ref, turnId);
        await this.verifyCachedBinding(cached, signal);
        if(signal?.aborted)throw new AppError('CANCELLED','缓存读取已取消。');
        this.cacheScope(ref, turnId);
        const value = cached.value.kind === 'candidate_continuation' && obj(cached.value.result).kind === 'candidate_page'
          ? obj(cached.value.result) : cached.value;
        const candidateRef = typeof value.resultRef === 'string' ? value.resultRef : typeof value.candidateRef === 'string' ? value.candidateRef : undefined;
        if (candidateRef && ['candidate_page', 'candidate_output', 'candidate_output_page'].includes(String(value.kind))) {
          const pageRows = Array.isArray(value.data) ? value.data as ObjectValue[] : [];
          const prepared = value.presentation !== undefined;
          const completionScope = prepared && value.scope && typeof value.scope === 'object' && obj(value.scope).completion_scope === 'exhaustive'
            ? 'exhaustive' : 'selected';
          const subjectIds = prepared ? undefined : selected?.subjectIds;
          if (subjectIds && subjectIds.some(id => pageRows.filter(row => row.id === id).length !== 1))
            throw new AppError('CANDIDATE_ID_MISMATCH', '展示作品不属于此缓存成员窗口，不能从其他页或引用补入。');
          const binding = this.candidateBinding(cached.accessContext, candidateRef), currentSet = this.funnel.candidates.get(candidateRef, binding);
          const currentMembers = new Map(currentSet.rows.map(row => [row.id, row])), selectedIds = subjectIds ? new Set(subjectIds) : undefined;
          if (subjectIds?.some(id => !currentMembers.has(id)))
            throw new AppError('CANDIDATE_ID_MISMATCH', '展示作品已经不属于此引用的已通过结果，需在原范围重新核实。');
          if (Array.isArray(value.resourceCandidateVersions)) {
            const versions = value.resourceCandidateVersions as ObjectValue[];
            if (versions.length !== currentMembers.size || versions.some(row => {
              const current = currentMembers.get(Number(row.id));
              return !current || row.version !== candidateFactVersion(current);
            })) throw new AppError('RESOURCE_VERSION_CHANGED', '候选事实已经刷新，旧展示引用需重新准备。');
          }
          for (const row of pageRows) {
            if (selectedIds && !selectedIds.has(Number(row.id))) continue;
            const current = currentMembers.get(Number(row.id));
            if (!current || Object.entries(current.facts).some(([field, fact]) => Object.hasOwn(row, field) && !isDeepStrictEqual(row[field], fact))
              || row.fieldStates && Object.entries(obj(row.fieldStates)).some(([field, state]) => !isDeepStrictEqual(current.fieldStates[field as CandidateField], state)))
              throw new AppError('RESOURCE_VERSION_CHANGED', '候选事实已经刷新，旧展示引用需重新准备。');
          }
          candidatePresentationSet(this.funnel.candidates, candidateRef, binding, cached.accessContext, completionScope, subjectIds);
        }
        return cached;
      } catch (error) {
        if (error instanceof AppError && !error.sourceTool) Object.defineProperty(error, 'sourceTool', { value: cached.sourceTool });
        throw error;
      }
    };
    return context ? this.readContexts.run(context, read) : read();
  }
  private async readCachedFields(args: ObjectValue, turnId: string,signal?:AbortSignal): Promise<ObjectValue> {
    const cached = this.cacheScope(String(args.resource_ref), turnId);
    await this.verifyCachedBinding(cached,signal);
    if(signal?.aborted)throw new AppError('CANCELLED','缓存读取已取消。');
    this.cacheScope(cached.resourceRef,turnId);
    const fields = Array.isArray(args.fields) ? args.fields as string[] : [];
    assertResourceFields(cached.sourceTool, fields);
    let value = cached.value;
    if (Array.isArray(args.keys)) {
      if (!Array.isArray(value.data)) throw new AppError('INVALID_INPUT', '本引用不是可按成员筛选的分页资源。');
      const identities = (item: unknown): ObjectValue => {
        const row = obj(item);
        const target = row.target && typeof row.target === 'object' ? obj(row.target) : undefined;
        return { ...row, ...(target ? { id: target.id, kind: target.kind } : {}), ...(row.subject && typeof row.subject === 'object' ? { subjectId: obj(row.subject).id } : {}), ...(row.person && typeof row.person === 'object' ? { personId: obj(row.person).id } : {}), ...(row.character && typeof row.character === 'object' ? { characterId: obj(row.character).id } : {}) };
      };
      const rows = value.data as unknown[];
      const selected: unknown[] = [];
      for (const key of args.keys) {
        const wanted = typeof key === 'number' ? { id: key } : obj(key);
        const matches = rows.filter(row => Object.entries(wanted).every(([field, expected]) => identities(row)[field] === expected));
        if (matches.length !== 1) throw new AppError('INVALID_INPUT', '成员主键不属于引用或不唯一；关联资源必须提供复合主键。');
        selected.push(matches[0]);
      }
      value = { ...value, data: selected };
    }
    let projected = projectModelResult(value, cached.sourceTool, { fields });
    let range: ObjectValue | undefined;
    const needsRange = (raw: unknown): boolean => {
      if (Array.isArray(raw)) return raw.some(needsRange);
      if (!raw || typeof raw !== 'object') return false;
      return Object.entries(obj(raw)).some(([field,item]) => fields.includes(field)
        ? typeof item === 'string' ? Array.from(item).length > 5000
          : item && typeof item === 'object' && !Array.isArray(item) && typeof obj(item).text === 'string' && Array.from(String(obj(item).text)).length > 5000
        : needsRange(item));
    };
    if (args.range || needsRange(projected)) {
      const input = (args.range ?? {offset:0,limit:5000}) as CachedRange;
      const offset = input.offset ?? 0, limit = input.limit ?? 500;
      const lengths: number[] = [];
      const slice = (raw: unknown): unknown => {
        if (typeof raw === 'string') {
          const chars = Array.from(raw);
          lengths.push(chars.length);
          return chars.slice(offset, offset + limit).join('');
        }
        if (Array.isArray(raw)) {
          lengths.push(raw.length);
          return raw.slice(offset, offset + limit);
        }
        if (raw && typeof raw === 'object' && typeof obj(raw).text === 'string') {
          const row = obj(raw), chars = Array.from(String(row.text));
          lengths.push(chars.length);
          return { ...row, text: chars.slice(offset, offset + limit).join(''), isFullText:offset===0&&offset+limit>=chars.length, range: { offset, returnedChars:Math.min(limit,Math.max(0,chars.length-offset)),totalChars:chars.length,nextOffset:offset + limit < chars.length ? offset + limit : null } };
        }
        return raw;
      };
      const walk = (raw: unknown): unknown => {
        if (Array.isArray(raw)) return raw.map(walk);
        if (!raw || typeof raw !== 'object') return raw;
        return Object.fromEntries(Object.entries(obj(raw)).map(([field, item]) => [field, fields.includes(field) ? slice(item) : walk(item)]));
      };
      projected = walk(projected) as ObjectValue;
      const total = Math.max(0, ...lengths);
      range = { offset, limit, total, nextOffset: offset + limit < total ? offset + limit : null, complete: offset + limit >= total };
    }
    const declaredStates = value.resourceFieldStates as ObjectValue | undefined;
    const hasFact = (raw: unknown, field: string): boolean => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
      const row = obj(raw);
      if (Object.hasOwn(row, field)) return row[field] !== null && row[field] !== undefined;
      return ['subject', 'person', 'character', 'episode', 'target'].some(key => hasFact(row[key], field));
    };
    const fieldStates = Object.fromEntries(fields.map(field => {
      const state = declaredStates?.[field];
      if (state !== undefined) return [field, state];
      const rows = Array.isArray(value.data) ? value.data : [value];
      const failed = (raw:unknown):boolean => {
        if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
        const row=obj(raw);
        return (row.resourceFieldStates as ObjectValue|undefined)?.[field]==='failed'
          || ['subject','person','character','episode'].some(key=>failed(row[key]));
      };
      if(rows.some(failed))return [field,'failed'];
      return [field, rows.length>0&&rows.every(row => hasFact(row, field)) ? 'known' : 'unknown'];
    }));
    return { schemaVersion: 1, kind: 'cached_resource', resourceRef: cached.resourceRef, sourceTool: cached.sourceTool, value: projected, accessContext: cached.accessContext, fields, fieldStates, ...(range ? { range } : {}) };
  }
  private async callScoped(name: string, argumentsValue: unknown, signal?: AbortSignal, guard?: McpWriteGuard, batch?: McpBatchScope): Promise<unknown> {
    const args = validateToolArguments(name, argumentsValue);
    const definition = findToolDefinition(name);
    const detailEpoch = this.funnel.detailEpoch;
    if (definition.effect === 'write' && !guard) throw new AppError('AUTHORIZATION_REQUIRED', '写入需要宿主绑定账户及具体操作的授权。');
    // 私人状态只描述读取时的快照；任何已授权写入都会使本连接的关系快照失效。
    if (definition.effect === 'write') { this.cache.invalidate(); this.collectionQueryInputs.clear(); this.clearCandidateDetails(); this.personCharacters.clear(); this.funnel.close(); this.relations.close(); this.relationSources.clear(); }
    const cacheEpoch=this.operationCacheEpoch.getStore();
    if(definition.effect==='write'&&cacheEpoch)cacheEpoch.epoch=this.cache.epoch;
    let context = anonymousContext();
    let checked = false;
    let dispatched = false;
    let readScope: McpReadScope | undefined;
    try {
      if (batch) {
        const scope = batchScope(batch);
        if (!this.batchContext) {
          if (scope.phase !== 'prepare' || name !== 'get_current_user') throw new AppError('BATCH_CONTEXT_EXPIRED', '批次须从完整账户预检开始。');
          const account = await this.identity(signal);
          if (!account.account) throw new AppError('BGM_AUTH_REQUIRED', '批次写入须先登录。');
          await this.transport.setBatchSession?.(true);
          this.batchContext = { id: scope.id, phase: scope.phase, context: structuredClone(account), usedNsfw: false };
        }
        if (scope.id !== this.batchContext.id) throw new AppError('BATCH_SCOPE_ACTIVE', '已有宿主批次上下文，不能交叉使用。');
        if (scope.phase !== this.batchContext.phase) {
          if (scope.phase === 'verify' && name === 'get_current_user') {
            const previous = structuredClone(this.batchContext.context);
            const fresh = await this.identity(signal);
            if (this.batchContext.usedNsfw) await this.nsfw(fresh, signal, true);
            if (fresh.account?.id !== this.batchContext.context.account?.id) throw new AppError('ACCOUNT_CHANGED', '整批回读前账户改变，不能核实原账户写入。');
            if (this.batchContext.usedNsfw && (!isDeepStrictEqual(fresh.nsfw, previous.nsfw) || fresh.nsfwApplied !== previous.nsfwApplied)) {
              throw new AppError('NSFW_SCOPE_CHANGED', '整批开始与回读的NSFW权限范围不同，未混用预检范围核实写入；已提交结果保留待核实。', fresh);
            }
            this.batchContext.context = structuredClone(fresh);
          } else if (!(scope.phase === 'submit' && this.batchContext.phase === 'prepare') && scope.phase !== 'close') {
            throw new AppError('BATCH_SCOPE_INVALID', '批次阶段不能回退或重新提交。');
          }
          this.batchContext.phase = scope.phase;
        }
        if (definition.effect === 'write' && (scope.phase !== 'submit' || !guard?.batchPreparation)) throw new AppError('AUTHORIZATION_REQUIRED', '批次提交必须使用宿主冻结快照。');
        if (definition.effect === 'read' && scope.phase === 'submit') throw new AppError('BATCH_SCOPE_INVALID', '批次提交阶段不执行逐项预检或回读。');
        context = structuredClone(this.batchContext.context);
      }
      else if (guard?.batchPreparation) throw new AppError('AUTHORIZATION_REQUIRED', '冻结快照只能在宿主批次上下文中提交。');
      else {
        const route = planRead(name, args);
        if (['refine_subject_candidates', 'expand_subject_relations', 'get_candidate_coverage', 'get_candidate_lineage', 'continue_subject_query', 'prepare_candidate_output'].includes(name) || args.result_mode === 'candidates') {
          const owner = this.candidateOwner();
          const ref = args.candidate_ref ?? args.merge_ref;
          if (typeof ref === 'string') {
            const stored = this.funnel.candidates.peekBinding(ref, owner);
            if (stored.binding.accountId !== null) route.requiresIdentity = true;
            else if (stored.binding.scopeKey.startsWith('public:collections:')) route.requiresIdentity = false;
          }
          if (typeof args.collection_ref === 'string' && this.funnel.collections.peek(args.collection_ref, owner).binding.accountId !== null) route.requiresIdentity = true;
          if (typeof args.coverage_ref === 'string' && this.funnel.candidates.peekCoverageBinding(args.coverage_ref, owner).binding.accountId !== null) route.requiresIdentity = true;
        }
        if (route.requiresIdentity || route.requiresNsfw) {
          try {
            context = await this.identity(signal);
            if (route.requiresIdentity && !context.account) throw new AppError('BGM_AUTH_REQUIRED', '本人资料或修改需要先登录。');
            if (route.requiresNsfw || name === 'get_current_user' && args.check_nsfw === true) await this.nsfw(context, signal, name === 'get_current_user');
          } catch (error) {
            if (route.requiresIdentity || signal?.aborted || error instanceof AppError && error.code === 'CANCELLED') throw error;
            context = anonymousContext();
          }
        }
      }
      if (batch && name === 'get_current_user' && args.check_nsfw === true) await this.nsfw(context, signal, true);
      checked = true;
      if (!batch && definition.effect === 'read' && context.account && name !== 'get_person_characters' && this.transport.bindReadScope) {
        readScope = await this.transport.bindReadScope(context, signal);
      }
      if (isCommunityTool(name)) {
        context.source = 'p1'; context.nsfwApplied = context.account !== null && context.nsfw.allowed === true && context.nsfw.preference !== false;
        const execute = EXECUTORS[name];
        if (!execute) throw new AppError('UNKNOWN_TOOL', '未登记的社区工具。');
        const result = await execute(this.toolContext, args, context, signal) as ObjectValue;
        this.cache.rememberFull(result, { ...this.community.completeResource(result), accessContext: context });
        checkCommunityResponse(name, result, args,definition.outputSchema);
        await readScope?.verify();
        return result;
      }
      if (guard && context.account?.id !== guard.accountId) throw new AppError('ACCOUNT_CHANGED', '当前账户与宿主授权账户不一致，未提交。');
      dispatched = true;
      let value: unknown;
      try { value = await this.dispatch(name, args, context, signal, guard); }
      catch (error) {
        const route = planRead(name, args);
        if (batch || guard || context.account || this.relationCapture.getStore()?.allowAccount === false || this.funnel.candidateDetailCapture.getStore()?.allowAccount === false || !route.canFallbackToAccount || !(error instanceof AppError) || error.code !== 'BGM_HTTP_404') throw error;
        const initial = error;
        try {
          const account = await this.identity(signal);
          if (!account.account) throw initial;
          await this.nsfw(account, signal);
          if (account.nsfw.allowed !== true || account.nsfw.preference === false) throw initial;
          context = account;
          value = await this.dispatch(name, args, context, signal);
        } catch (fallback) {
          if (signal?.aborted || fallback instanceof AppError && fallback.code === 'CANCELLED') throw fallback;
          if (this.relationCapture.getStore()?.allowAccount && fallback instanceof AppError
            && ['ACCOUNT_CHANGED', 'BGM_AUTH_EXPIRED', 'BGM_AUTH_REQUIRED', 'NSFW_SCOPE_CHANGED', 'NSFW_SCOPE_MISMATCH'].includes(fallback.code)) throw fallback;
          throw initial;
        }
      }
      if (definition.effect === 'read' && !context.account && this.relationCapture.getStore()?.allowAccount !== false && this.funnel.candidateDetailCapture.getStore()?.allowAccount !== false && this.hasNsfw(value) && planRead(name, args).canFallbackToAccount) {
        try {
          const account = await this.identity(signal);
          if (account.account) {
            await this.nsfw(account, signal);
            if (account.nsfw.allowed === true && account.nsfw.preference !== false) {
              const recovered = await this.dispatch(name, args, account, signal);
              context = account; value = recovered;
            }
          }
        } catch (error) {
          if (signal?.aborted || error instanceof AppError && error.code === 'CANCELLED') throw error;
          if (this.relationCapture.getStore()?.allowAccount && error instanceof AppError
            && ['ACCOUNT_CHANGED', 'BGM_AUTH_EXPIRED', 'BGM_AUTH_REQUIRED', 'NSFW_SCOPE_CHANGED', 'NSFW_SCOPE_MISMATCH'].includes(error.code)) throw error;
        }
      }
      if (definition.effect === 'read' && value && typeof value === 'object' && !Array.isArray(value) && name !== 'query_user_collections') value = await this.gateNsfw(obj(value), context, signal);
      let result = value;
      if (name === 'get_subject_details') result = subjectDetails(value, args.include as SubjectInclude[], Number(args.subject_id));
      if (name === 'get_user_collections') result = collectionPage(value, args);
      if (name === 'get_index_subjects') result = indexSubjectPage(value, args);
      if (name === 'browse_subjects') result = browseSubjectPage(value, args);
      if (['search_subjects', 'get_subject_relations', 'get_character_subjects', 'get_person_subjects'].includes(name)) {
        const page = obj(value);
        result = subjectPage({ ...page, ...(context.queryCoverage ? { totalKind: page.totalKind ?? context.queryCoverage.totalKind } : {}) }, args, !['search_subjects', 'browse_subjects'].includes(name));
      }
      if (name === 'get_daily_broadcast') {
        const raw = obj(value); const days = raw.data as ObjectValue[];
        const data = days.map(day => {
          const weekday = obj(day.weekday); return {
            weekday: compact({ id: weekday.id, en: weekday.en, cn: weekday.cn, ja: weekday.ja }),
            subjects: subjectPage({ data: day.items, total: day.total, limit: day.limit, offset: day.offset }, args, true)
          };
        });
        if (new Set(data.map(day => day.weekday.id)).size !== data.length) throw new AppError('INVALID_RESPONSE', '放送日历星期重复。');
        result = {
          schemaVersion: 1, kind: 'weekly_schedule', data, complete: data.length === 7 && data.every(day => day.subjects.page.complete),
          visibility: 'public', readAt: new Date().toISOString()
        };
      }
      if (args.result_mode === 'candidates' && ['search_subjects', 'browse_subjects', 'get_user_collections'].includes(name)) {
        result = await this.recallCandidates(name, obj(result), args, context, signal);
      }
      if (definition.effect === 'read' && !(name === 'get_person_characters' && args.result_mode === 'candidates') && !['refine_subject_candidates', 'expand_subject_relations', 'get_candidate_coverage', 'get_candidate_lineage', 'continue_subject_query', 'prepare_candidate_output', 'query_user_collections', 'get_subject_details', 'get_user_collections', 'get_index_subjects', 'search_subjects', 'browse_subjects', 'get_subject_relations', 'get_character_subjects', 'get_person_subjects', 'get_daily_broadcast'].includes(name)) {
        result = resourceResult(name, value, args);
        checkResourceResponse(name, result, args, definition.outputSchema!);
      }
      result = { ...obj(result), accessContext: context };
      if (context.account && context.nsfw.allowed === false || context.queryCoverage?.nsfw === 'excluded') {
        const verifyScope = (value: unknown): void => {
          if (!value || typeof value !== 'object') return;
          if (Array.isArray(value)) { value.forEach(verifyScope); return; }
          const row = value as ObjectValue;
          if (row.nsfw === true && (['subject', 'character', 'person'].includes(String(row.entity)) || row.subjectId !== undefined)) throw new AppError('NSFW_SCOPE_MISMATCH', '源数据包含当前账户NSFW权限之外的条目，未返回不一致的结果。');
          Object.values(row).forEach(verifyScope);
        };
        verifyScope(result);
      }
      if (definition.outputSchema) {
        try { checkOutput(definition.outputSchema, { value: result }); }
        catch (error) { if (definition.effect === 'write') throw new SubmissionError('MCP_INVALID_RESULT', '提交回执不符合固定输出契约；仍须独立核实。', result as import('../support/errors.js').SubmissionReceipt); throw error; }
      }
      if (definition.effect === 'write') checkSubmission(name, result, args, guard!.accountId, guard?.subjectId, guard?.prepared);
      checkSubjectResponse(name, result, args, definition.inputSchema);
      await readScope?.verify();
      if (name === 'get_subject_image' && typeof obj(result).url === 'string') {
        const target = obj(obj(result).target); this.funnel.candidates.cacheResourceFacts(this.candidateBinding(context), { id: Number(target.id), facts: { image: String(obj(result).url) }, sources: [] });
      }
      if (name === 'get_subject_details' && detailEpoch === this.funnel.detailEpoch) {
        const capture = this.funnel.candidateDetailCapture.getStore();
        // 候选内部读取在调用返回后的来源标记核对结束后提交缓存。
        if (capture) Object.assign(capture, { raw: obj(value), source: context.source, accountId: context.account?.id ?? null });
        else {
          const binding = this.candidateBinding(context);
          const seed = this.candidateSeed(obj(result));
          this.funnel.candidates.cacheResourceFacts(binding, {
            ...seed, requiresNsfw: seed.requiresNsfw || context.nsfwApplied,
            sources: [{
              tool: name, source: context.source, scope: JSON.stringify({ subject_id: args.subject_id, include: args.include }),
              complete: true, scannedCount: 1, total: 1, nextOffset: null, privateRecords: 'not_applicable'
            }]
          });
          this.cacheCandidateDetails(obj(value), context, binding, Number(args.subject_id), context);
        }
      }
      if(definition.effect==='read'&&resourceOutputSchema(name)) {
        const full=completeResourceResult(name,value,args,obj(result));
        this.cache.rememberFull(obj(result),{...full.value,accessContext:context,resourceFieldStates:full.fieldStates});
      } else if(name==='get_subject_details') {
        const full=completeSubjectResource(value,Number(args.subject_id));
        this.cache.rememberFull(obj(result),{...full.value,accessContext:context,resourceFieldStates:full.fieldStates});
      }
      return result;
    } catch (error) {
      if (!(error instanceof AppError)) error = new AppError(signal?.aborted ? 'CANCELLED' : 'INTERNAL_ERROR', signal?.aborted ? '操作已取消，未返回未核实的结果。' : '本地 MCP 操作异常，未将其解释为资源不存在或未收藏。');
      if (!dispatched && definition.effect === 'write' && guard && error instanceof AppError && !(error instanceof SubmissionError)) {
        error = new SubmissionError(error.code, error.message, new SubmissionTracker(name, args, guard.accountId, guard.subjectId).failed());
      }
      if (error instanceof AppError) {
        if (error.accessContext === undefined) Object.defineProperty(error, 'accessContext', { value: checked ? context : unverifiedContext() });
        if (error.sourceTool === undefined) Object.defineProperty(error, 'sourceTool', { value: name });
      }
      throw error;
    } finally {
      try { await readScope?.close(); }
      catch { throw new AppError('INTERNAL_ERROR', '本地读取上下文关闭失败，未返回成功结果。', checked ? context : unverifiedContext()); }
      if (batch?.phase === 'close' && this.batchContext?.id === batch.id) {
        this.transport.clearReadContext?.(`batch:${batch.id}`);
        this.batchContext = undefined; await this.transport.setBatchSession?.(false);
      }
    }
  }
  private async dispatch(name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal, guard?: McpWriteGuard): Promise<unknown> {
    const execute = EXECUTORS[name];
    if (execute) return execute(this.toolContext, validateToolArguments(name, argumentsValue), context, signal);
    return this.readDispatch.dispatch(name, argumentsValue, context, signal, guard);
  }
  
  
  
  
  
  
  
  /** 保存固定详情资源的完整body；模型可见投影不影响后续字段复用。 */
  
  
  
  
  
  
  
  /** 每父完整原始来源只读一次；内部切页仍走规范化和可见范围校验，不受公开offset上限截断。 */
  
  
  /** 续读同一来源只更新原生输入，来源工作/结果句柄由CandidateQuery沿原阶段推进。 */
  
  
  
  
  
  
    private write(name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown> {
    return this.writeSubmission.write(name, args, guard, signal);
  }
  /** 批次已在开始阶段核实全部对象和原值；这里仅执行固定提交映射。 */
  
  
}
