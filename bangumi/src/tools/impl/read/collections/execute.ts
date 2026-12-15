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
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 名称筛选时的上游页大小 */
const FILTER_PAGE_SIZE = 50;

/** 名称筛选最多扫描的条数 */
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

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<ToolResultOf<'user_collections'>> {
  const username = resolveUsername(args, deps);
  const query = args.query?.trim() ?? '';
  if (query === '') {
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
  const matched: UserCollection[] = [];
  let upstreamTotal: number | null = null;
  let scanned = 0;
  let offset = 0;
  while (scanned < FILTER_SCAN_LIMIT) {
    const page = await fetchPage(client, username, args, offset, FILTER_PAGE_SIZE, signal);
    if (upstreamTotal === null) upstreamTotal = page.total;
    for (const item of page.data) {
      if (matchesQuery(item, query)) matched.push(item);
    }
    scanned += page.size;
    if (
      page.size === 0 ||
      page.size < FILTER_PAGE_SIZE ||
      (upstreamTotal !== null && scanned >= upstreamTotal)
    ) {
      break;
    }
    offset += page.size;
    await new Promise(resolve => setTimeout(resolve, PAGE_GAP_MS));
  }
  const data = matched.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'user_collections',
    visibility: 'public',
    username,
    data,
    query,
    matchedTotal: matched.length,
    page: buildPageMeta({
      total: upstreamTotal,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: upstreamTotal !== null ? 'exact' : 'unknown'
    })
  };
}
