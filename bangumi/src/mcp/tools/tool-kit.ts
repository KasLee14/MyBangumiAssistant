/**
 * 工具文件公共构件
 *
 * 职责：提供工具声明工厂、入口执行类型与工具上下文；每个工具文件只写自己的声明与专属实现。
 * 边界：不含任何具体工具；共享状态机（CandidateQuery、funnel、RelationQuery、CommunityService、write-boundary）仍由各域模块提供。
 */

import type { McpToolDefinition } from '../catalog/schema-kit-types.js';
import type { AsyncLocalStorage } from 'node:async_hooks';
import type { AccessContext } from '../contract/access-context.js';
import type { BatchPreparation } from '../contract/batch-context.js';
import type { McpWriteGuard } from '../contract/write-guard.js';
import type { ObjectValue } from '../contract/value.js';
import type { SubmissionTracker } from '../contract/write/submission.js';
import type { CandidateBinding, CandidateStore } from '../contract/candidate/candidate-store.js';
import type { CandidateReaders } from './candidate/lib/candidate-readers.js';
import type { PersonCandidates } from '../contract/candidate/person-candidates.js';
import type { CommunityReader } from './community/lib/community-service.js';
import type { RelationQuery } from './relation/lib/relation-query.js';
import type { McpRequestOptions, McpTransport } from '../upstream/transport.js';

type Spec = Omit<McpToolDefinition, 'effect' | 'access'>;

/** 公开只读工具：effect=read、access=public。 */
export const readTool = (spec: Spec): McpToolDefinition => ({ ...spec, effect: 'read', access: 'public' });

/** 需要登录的只读工具：effect=read、access=account。 */
export const accountReadTool = (spec: Spec): McpToolDefinition => ({ ...spec, effect: 'read', access: 'account' });

/** 写入工具：effect=write、access=account。 */
export const writeTool = (spec: Spec): McpToolDefinition => ({ ...spec, effect: 'write', access: 'account' });

/** 工具入口可用的宿主能力；由 service 构造一次，注入给每个 execute。 */
export interface ToolContext {
  readonly transport: McpTransport;
  readonly candidates: CandidateStore;
  readonly community: CommunityReader;
  readonly relations: RelationQuery;
  readonly personCandidates: PersonCandidates;
  readonly relationCapture: AsyncLocalStorage<{ raw?: unknown[]; allowAccount: boolean }>;
  allAccount(path: string, accountId: number, query?: ObjectValue, signal?: AbortSignal): Promise<unknown[]>;
  allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]>;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  candidateBinding(context: AccessContext, ref?: string): CandidateBinding;
  candidateOwner(): string;
  candidateReads(context: AccessContext, binding: CandidateBinding, username?: string): CandidateReaders;
  checkedAccount(signal?: AbortSignal): Promise<{ id: number; username: string }>;
  expandCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  hasNsfw(value: unknown): boolean;
  myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myEntityCollection(entity: 'characters' | 'persons', entityId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  ownedIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  related(indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  nsfw(context: AccessContext, signal?: AbortSignal, fresh?: boolean): Promise<void>;
  page(value: unknown, limit: number, offset: number): ObjectValue & { data: unknown[]; total: number };
  personCharacterPage(args: ObjectValue, context: AccessContext, signal?: AbortSignal, candidateMode?: boolean): Promise<unknown>;
  privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  queryCollectionCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  queryCollections(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  readResource(path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  refineCandidates(args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  relationPage(value: unknown, limit: number, offset: number): ObjectValue;
  searchPage(name: 'search_subjects' | 'search_characters' | 'search_persons', args: ObjectValue, body: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue>;
  selfUser(username: string, signal?: AbortSignal): Promise<{ id: number; username: string } | null>;
  dispatch(name: string, argumentsValue: unknown, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  write(name: string, args: ObjectValue, guard: import('../contract/write-guard.js').McpWriteGuard, signal?: AbortSignal): Promise<unknown>;
}

/** 工具入口：参数已由 catalog 校验，context 是当前读取轮次的访问上下文。 */
export type ToolExecute = (ctx: ToolContext, args: ObjectValue, context: AccessContext, signal?: AbortSignal) => Promise<unknown>;

/** 写入调用信封：宿主 guard、投递追踪器、批次快照与当前模式的提交函数。 */
export interface WriteInvocation {
  guard: McpWriteGuard;
  tracker: SubmissionTracker;
  prepared: BatchPreparation | undefined;
  submit(path: string, method: string, body?: unknown): Promise<unknown>;
}

/** 写入工具入口：prepared 与 legacy 两段都在工具文件内实现，共享提交函数由 service 注入。 */
export type WriteExecute = (ctx: ToolContext, args: ObjectValue, invocation: WriteInvocation, signal?: AbortSignal) => Promise<unknown>;
