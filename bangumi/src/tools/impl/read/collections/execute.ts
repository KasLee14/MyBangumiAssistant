/**
 * get_user_collections 执行
 *
 * 职责：解析本人或指定用户，按状态与名称读公开收藏并投影成分页载荷。
 * 边界：参数已由 schema 解析；仅匿名公开数据，不碰私有收藏。
 */
import type * as z from 'zod';

import type { ToolResultOf, UserCollection } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import {
  asArray,
  asRecord,
  BangumiError,
  buildPageMeta,
  COLLECTION_TYPE_LABELS,
  formatSubjectSummary,
  truncateText
} from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { readProfile } from '../../../../utils/web/index.js';
import { summarizeCollections } from './preferences.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 名称筛选时的上游页大小 */
const FILTER_PAGE_SIZE = 50;

/** 未知总量时限制扫描，已知总量按上游分页读完 */
const FILTER_SCAN_LIMIT = 1000;

/** 翻页间隔，避免连续请求触发上游限流 */
const PAGE_GAP_MS = 150;

/** 一条收藏记录投影 */
function collectionOf(row: Record<string, unknown>): UserCollection {
  const status = typeof row.type === 'number' ? row.type : null;
  const rating = typeof row.rate === 'number' ? row.rate : null;
  const tags = asArray(row.tags).filter((t): t is string => typeof t === 'string');
  const comment = truncateText(row.comment, 300).text;
  const subjectRaw = asRecord(row.subject);
  const subject: UserCollection['subject'] =
    Object.keys(subjectRaw).length > 0
      ? formatSubjectSummary(subjectRaw)
      : {
          id: typeof row.subject_id === 'number' ? row.subject_id : null,
          url:
            typeof row.subject_id === 'number' ? `https://bgm.tv/subject/${row.subject_id}` : null
        };
  return {
    subjectId: typeof row.subject_id === 'number' ? row.subject_id : (subject.id ?? null),
    subject,
    collectionStatus: status,
    collectionStatusLabel: status !== null ? (COLLECTION_TYPE_LABELS[status] ?? null) : null,
    personalRating: rating,
    ...(tags.length > 0 ? { personalTags: tags } : {}),
    ...(comment ? { comment } : {}),
    epStatus: typeof row.ep_status === 'number' ? row.ep_status : null,
    volStatus: typeof row.vol_status === 'number' ? row.vol_status : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null
  };
}

/** 判断一条收藏的名称是否命中关键词 */
function matchesQuery(item: UserCollection, query: string): boolean {
  const subject = item.subject;
  if (!('name' in subject)) return false;
  const needle = query.toLowerCase();
  return (
    subject.name.toLowerCase().includes(needle) ||
    (subject.nameCn ?? '').toLowerCase().includes(needle)
  );
}

/** 校验并解析用户名；省略时用本机账号 */
function resolveUsername(args: Args, deps: ToolDeps | undefined): string {
  const raw = args.username?.trim();
  const username =
    raw !== undefined && raw !== ''
      ? raw
      : deps?.agentDir === undefined
        ? null
        : readProfile(deps.agentDir);
  if (username === null || username === '') {
    throw new BangumiError('INVALID_INPUT', '还没有绑定 Bangumi 账号，无法查询「我的收藏」。', {
      hint: '请先在「我的 Bangumi」或设置里填写本人 Bangumi 用户名，再让助手查询。'
    });
  }
  if (username === '-') {
    throw new BangumiError(
      'INVALID_INPUT',
      '当前服务为匿名公开模式，不支持 username="-"（当前登录账户缩写）。',
      { hint: '请直接提供具体的 Bangumi 公开用户名或数字 UID。' }
    );
  }
  if (!/^[A-Za-z0-9_]+$/.test(username)) {
    throw new BangumiError('INVALID_INPUT', `无效的 Bangumi 用户名 "${username}"。`, {
      hint: 'Bangumi 用户名仅由英文字母、数字或下划线组成，也可直接传数字 UID。'
    });
  }
  return username;
}

async function fetchPage(
  client: BangumiClient,
  username: string,
  args: Args,
  offset: number,
  limit: number,
  signal?: AbortSignal
): Promise<{ data: UserCollection[]; total: number | null; size: number }> {
  const raw = asRecord(
    await client.v0(`/v0/users/${encodeURIComponent(username)}/collections`, {
      query: {
        subject_type: args.subject_type,
        type: args.collection_type,
        limit,
        offset
      },
      signal
    })
  );
  const data = asArray(raw.data).map(entry => collectionOf(asRecord(entry)));
  return {
    data,
    total: typeof raw.total === 'number' ? raw.total : null,
    size: data.length
  };
}

interface Snapshot {
  rows: UserCollection[];
  byId: Map<number, UserCollection>;
  coverage: NonNullable<ToolResultOf<'user_collections'>['coverage']>;
}

/** 每个客户端保留最近四组公开查询，五分钟后按需重建。 */
const indexes = new WeakMap<BangumiClient, Map<string, Snapshot>>();

/** 按账号、类型和状态隔离索引，仅在扫描成功后替换。 */
async function readIndex(
  client: BangumiClient,
  username: string,
  args: Args,
  signal?: AbortSignal
): Promise<Snapshot> {
  const cache = indexes.get(client) ?? new Map<string, Snapshot>();
  indexes.set(client, cache);
  const key = JSON.stringify([username, args.subject_type, args.collection_type]);
  const previous = cache.get(key);
  if (!args.refresh && previous && Date.now() - Date.parse(previous.coverage.asOf) < 300000)
    return previous;
  const rows: UserCollection[] = [];
  const byId = new Map<number, UserCollection>();
  let total: number | null = null;
  let complete = false;
  let scanned = 0;
  while (scanned < (total ?? FILTER_SCAN_LIMIT)) {
    const before = byId.size;
    signal?.throwIfAborted();
    const page = await fetchPage(
      client,
      username,
      args,
      scanned,
      Math.min(FILTER_PAGE_SIZE, (total ?? FILTER_SCAN_LIMIT) - scanned),
      signal
    );
    total ??= page.total;
    for (const row of page.data) {
      if (row.subjectId !== null) {
        if (byId.has(row.subjectId)) continue;
        byId.set(row.subjectId, row);
      }
      rows.push(row);
    }
    scanned += page.size;
    if (
      page.size === 0 ||
      (total !== null && scanned >= total) ||
      (total === null && page.size < FILTER_PAGE_SIZE)
    ) {
      complete =
        rows.length === scanned && byId.size === scanned && (total === null || scanned === total);
      break;
    }
    if (byId.size === before) break;
    if (scanned < (total ?? FILTER_SCAN_LIMIT))
      await new Promise(resolve => setTimeout(resolve, PAGE_GAP_MS));
  }
  const snapshot = {
    rows,
    byId,
    coverage: { scanned, total, complete, asOf: new Date().toISOString() }
  };
  cache.delete(key);
  if (!complete) return snapshot;
  if (cache.size >= 4) cache.delete(cache.keys().next().value ?? '');
  cache.set(key, snapshot);
  return snapshot;
}

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<ToolResultOf<'user_collections'>> {
  const username = resolveUsername(args, deps);
  const query = args.query?.trim() ?? '';
  if ([!!query, !!args.ids, !!args.preferences].filter(Boolean).length > 1)
    throw new BangumiError('INVALID_INPUT', 'query、ids 和 preferences 只能选择一种。');
  if (!query && !args.ids && !args.preferences) {
    if (args.refresh)
      indexes
        .get(client)
        ?.delete(JSON.stringify([username, args.subject_type, args.collection_type]));
    const page = await fetchPage(client, username, args, args.offset, args.limit, signal);
    return {
      kind: 'user_collections',
      visibility: 'public',
      username,
      data: page.data,
      page: buildPageMeta({
        total: page.total,
        limit: args.limit,
        offset: args.offset,
        returnedCount: page.data.length,
        totalKind: page.total !== null ? 'exact' : 'unknown'
      })
    };
  }
  const { rows, byId, coverage } = await readIndex(client, username, args, signal);
  const base = { kind: 'user_collections', visibility: 'public', username, coverage } as const;
  if (args.preferences || args.ids) {
    const ids = [...new Set(args.ids)];
    const selection = args.preferences
      ? summarizeCollections(rows)
      : {
          data: ids.flatMap(id => byId.get(id) ?? []),
          unmatchedIds: ids.filter(id => !byId.has(id))
        };
    const count = selection.data.length;
    return {
      ...base,
      ...selection,
      page: buildPageMeta({
        total: count,
        limit: Math.max(count, 1),
        offset: 0,
        returnedCount: count,
        totalKind: 'exact'
      })
    };
  }
  const matched = rows.filter(row => matchesQuery(row, query));
  const data = matched.slice(args.offset, args.offset + args.limit);
  return {
    ...base,
    data,
    query,
    matchedTotal: matched.length,
    page: {
      ...buildPageMeta({
        total: matched.length,
        limit: args.limit,
        offset: args.offset,
        returnedCount: data.length,
        totalKind: 'exact'
      }),
      total: coverage.total,
      totalKind: coverage.total === null ? 'unknown' : 'exact'
    }
  };
}

/** 只过滤当前页候选，下一页偏移仍采用上游值。 */
export async function filterRecommendations<
  T extends ToolResultOf<'subject_search' | 'subject_browse'>
>(
  client: BangumiClient,
  result: T,
  subjectType: Args['subject_type'],
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<T> {
  const args: Args = { subject_type: subjectType, offset: 0, limit: FILTER_PAGE_SIZE };
  const username = resolveUsername(args, deps);
  const { byId, coverage } = await readIndex(client, username, args, signal);
  const wishIds: number[] = [];
  const data = result.data.filter(({ id }) => {
    if (id === null) return false;
    const row = byId.get(id);
    if (!row) return coverage.complete;
    if (row.collectionStatus !== 1) return false;
    wishIds.push(id);
    return true;
  });
  const filtered = {
    ...result,
    data,
    recommendation: { username, coverage, wishIds, excluded: result.data.length - data.length },
    page: { ...result.page, total: null, totalKind: 'unknown' as const, returnedCount: data.length }
  };
  if ('typeCounts' in filtered) delete filtered.typeCounts;
  return filtered;
}
