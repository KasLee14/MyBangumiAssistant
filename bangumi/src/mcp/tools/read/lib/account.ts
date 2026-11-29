import { accountRead } from '../../../contract/read/account-read.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated, checkedUncollectedSubject } from '../../subject/lib/canonical.js';
import { AppError } from '../../../../support/errors.js';
import { obj, positive, type ObjectValue } from '../../../contract/value.js';
import type { AccessContext } from '../../../contract/access-context.js';
import type { McpRequestOptions, McpTransport } from '../../../upstream/transport.js';

/**
 * 账户读取
 *
 * 职责：本人收藏、章节进度、目录与关联作品的分页读取，以及「读完之后账户仍是同一个」的复核。
 * 边界：只经指定账户的传输通道读取并核对分页；不决定要不要读、不做 NSFW 判定，也不持有缓存。
 */

export interface AccountReadDeps {
  page(value: unknown, limit: number, offset: number): ObjectValue & { data: unknown[]; total: number };
  readonly transport: McpTransport;
}
export interface AccountReads {
  checkedAccount(signal?: AbortSignal): Promise<{ id: number; username: string }>;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  selfUser(username: string, signal?: AbortSignal): Promise<{ id: number; username: string } | null>;
  allAccount(path: string, accountId: number, query: ObjectValue, signal?: AbortSignal): Promise<unknown[]>;
  myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myEntityCollection(entity: 'characters' | 'persons', entityId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  myIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  ownedIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  related(indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]>;
  readResource(path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown>;
  publicNullable(path: string, signal?: AbortSignal): Promise<unknown>;
}
export function createAccountReads(deps: AccountReadDeps): AccountReads {
  return {
    checkedAccount: (signal) => checkedAccount(deps, signal),
    assertAccount: (accountId, signal) => assertAccount(deps, accountId, signal),
    selfUser: (username, signal) => selfUser(deps, username, signal),
    allAccount: (path, accountId, query, signal) => allAccount(deps, path, accountId, query, signal),
    myCollection: (subjectId, accountId, signal) => myCollection(deps, subjectId, accountId, signal),
    myEntityCollection: (entity, entityId, accountId, signal) => myEntityCollection(deps, entity, entityId, accountId, signal),
    myIndex: (indexId, accountId, signal) => myIndex(deps, indexId, accountId, signal),
    ownedIndex: (indexId, accountId, signal) => ownedIndex(deps, indexId, accountId, signal),
    related: (indexId, subjectId, accountId, signal) => related(deps, indexId, subjectId, accountId, signal),
    privateEpisode: (episodeId, accountId, signal) => privateEpisode(deps, episodeId, accountId, signal),
    allPrivateEpisodes: (subjectId, accountId, signal) => allPrivateEpisodes(deps, subjectId, accountId, signal),
    readResource: (path, options, context, signal) => readResource(deps, path, options, context, signal),
    publicNullable: (path, signal) => publicNullable(deps, path, signal),
  };

async function checkedAccount(deps: AccountReadDeps, signal?: AbortSignal): Promise<{ id: number; username: string }> {
  const user = await deps.transport.currentUser(signal, false);
  positive(user.id);
  if (typeof user.username !== 'string' || !user.username) throw new AppError('INVALID_RESPONSE', '当前账户缺少用户名。');
  return user;
}

async function assertAccount(deps: AccountReadDeps, accountId: number, signal?: AbortSignal): Promise<void> {
  if ((await checkedAccount(deps, signal)).id !== accountId) throw new AppError('ACCOUNT_CHANGED', '读取或修改期间登录账户改变。');
}

async function selfUser(deps: AccountReadDeps, username: string, signal?: AbortSignal): Promise<{ id: number; username: string } | null> {
  if (username === '-') return checkedAccount(deps, signal);
  // 显式用户名代表公开读取；绝不为了判断他人身份加载本机凭据或访问 /me。
  return null;
}

async function allAccount(deps: AccountReadDeps, path: string, accountId: number, query: ObjectValue = {}, signal?: AbortSignal): Promise<unknown[]> {
  const all: unknown[] = []; const seen = new Set<number>(); let total: number | undefined;
  for (let offset = 0; offset < 10000; offset += 100) {
    signal?.throwIfAborted();
    const page = deps.page(await deps.transport.account(path, { query: { ...query, limit: 100, offset }, expectedAccountId: accountId }, signal), 100, offset);
    if (total !== undefined && total !== page.total) throw new AppError('INCOMPLETE_DATA', '分页总数在读取期间变化。');
    total = page.total;
    if (total > 10000) throw new AppError('INCOMPLETE_DATA', '账户分页超过安全读取上限。');
    for (const raw of page.data) { const id = positive(obj(raw).id); if (seen.has(id)) throw new AppError('INCOMPLETE_DATA', '分页记录重复。'); seen.add(id); all.push(raw); }
    if (all.length === total) { await assertAccount(deps, accountId, signal); return all; }
  }
  throw new AppError('INCOMPLETE_DATA', '账户分页未完整读取。');
}

async function myCollection(deps: AccountReadDeps, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null> {
  const value = obj(await deps.transport.account(`/p1/subjects/${subjectId}`, { expectedAccountId: accountId }, signal));
  if (value.id !== subjectId) throw new AppError('INVALID_RESPONSE', '作品快照返回了其他对象。');
  if (!Object.hasOwn(value, 'interest') || value.interest === null) {
    checkedUncollectedSubject(value);
    return null;
  }
  return canonicalCollection(value);
}

async function myEntityCollection(deps: AccountReadDeps, entity: 'characters' | 'persons', entityId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null> {
  const all = await allAccount(deps, `/p1/collections/${entity}`, accountId, {}, signal);
  const value = all.find(item => obj(item).id === entityId);
  return value === undefined ? null : { ...obj(value), id: entityId, collected: true };
}

async function myIndex(deps: AccountReadDeps, indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
  const index = canonicalIndex(await deps.transport.account(`/p1/indexes/${indexId}`, { expectedAccountId: accountId }, signal));
  if (index.id !== indexId) throw new AppError('INVALID_RESPONSE', '目录响应返回了其他对象。');
  const all = await allAccount(deps, '/p1/collections/indexes', accountId, {}, signal);
  return { ...index, collected: all.some(item => obj(item).id === indexId) };
}

async function ownedIndex(deps: AccountReadDeps, indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
  const index = canonicalIndex(await deps.transport.account(`/p1/indexes/${indexId}`, { expectedAccountId: accountId }, signal));
  if (index.id !== indexId) throw new AppError('INVALID_RESPONSE', '目录响应返回了其他对象。');
  if (index.ownerId !== accountId) throw new AppError('PERMISSION_DENIED', '只能修改当前账户拥有的目录。');
  await assertAccount(deps, accountId, signal);
  return index;
}

async function related(deps: AccountReadDeps, indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
  const all = await allAccount(deps, `/p1/indexes/${indexId}/related`, accountId, { cat: 0 }, signal);
  const matches = all.map(canonicalRelated).filter(item => item.subject_id === subjectId);
  if (matches.length !== 1) throw new AppError('INVALID_INPUT', '目录作品不存在或不唯一。');
  return matches[0]!;
}

async function privateEpisode(deps: AccountReadDeps, episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue> {
  const result = canonicalEpisode(await deps.transport.account(`/p1/episodes/${episodeId}`, { expectedAccountId: accountId }, signal));
  if (result.id !== episodeId) throw new AppError('INVALID_RESPONSE', '章节响应返回了其他对象。');
  return result;
}

async function allPrivateEpisodes(deps: AccountReadDeps, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]> {
  const data = (await allAccount(deps, `/p1/subjects/${subjectId}/episodes`, accountId, {}, signal)).map(canonicalEpisode);
  if (data.some(ep => ep.subject_id !== subjectId)) throw new AppError('INVALID_RESPONSE', '章节所属作品与请求不一致。');
  return data;
}

async function readResource(deps: AccountReadDeps, path: string, options: McpRequestOptions, context: AccessContext, signal?: AbortSignal): Promise<unknown> {
  return context.account ? accountRead(deps.transport, path, options, context, signal) : deps.transport.public(path, options, signal);
}

async function publicNullable(deps: AccountReadDeps, path: string, signal?: AbortSignal): Promise<unknown> {
  try { return await deps.transport.public(path, {}, signal); }
  catch (error) { if (error instanceof AppError && error.code === 'BGM_HTTP_404') return null; throw error; }
}
}
