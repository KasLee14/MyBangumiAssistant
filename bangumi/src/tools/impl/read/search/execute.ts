/**
 * search 执行
 *
 * 职责：三个搜索目标的上游分派与载荷拼装，供三个工具共用。
 * 边界：模式互斥已由各自的 schema 表达；HTTP 与字段投影在 utils/bangumi。
 */
import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient, JsonRecord } from '../../../../utils/bangumi/index.js';
import {
  asArray,
  asRecord,
  BangumiError,
  buildPageMeta,
  formatCharacterSummary,
  formatPersonSummary,
  formatSubjectSummary
} from '../../../../utils/bangumi/index.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function assertValidDate(date: string, fieldName: string): void {
  if (!DATE_RE.test(date)) {
    throw new BangumiError('INVALID_INPUT', `${fieldName} 必须为 YYYY-MM-DD 格式。`);
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new BangumiError('INVALID_INPUT', `${fieldName} 不是真实存在的日期：${date}。`);
  }
}

/** 作品搜索：关键词可空，配合筛选条件做纯条件检索。 */
export async function handleSearchSubjects(
  client: BangumiClient,
  args: {
    keyword: string;
    subject_type?: 1 | 2 | 3 | 4 | 6 | undefined;
    sort: 'match' | 'heat' | 'rank' | 'score';
    tags?: string[] | undefined;
    meta_tags?: string[] | undefined;
    rating_min?: number | undefined;
    rating_max?: number | undefined;
    rating_count_min?: number | undefined;
    rating_count_max?: number | undefined;
    rank_min?: number | undefined;
    rank_max?: number | undefined;
    air_date_min?: string | undefined;
    air_date_max?: string | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_search'>> {
  if (args.air_date_min) assertValidDate(args.air_date_min, 'air_date_min');
  if (args.air_date_max) assertValidDate(args.air_date_max, 'air_date_max');
  if (
    args.rating_min !== undefined &&
    args.rating_max !== undefined &&
    args.rating_min > args.rating_max
  ) {
    throw new BangumiError('INVALID_INPUT', 'rating_min 不能大于 rating_max。');
  }
  if (
    args.rating_count_min !== undefined &&
    args.rating_count_max !== undefined &&
    args.rating_count_min > args.rating_count_max
  ) {
    throw new BangumiError('INVALID_INPUT', 'rating_count_min 不能大于 rating_count_max。');
  }
  if (args.rank_min !== undefined && args.rank_max !== undefined && args.rank_min > args.rank_max) {
    throw new BangumiError('INVALID_INPUT', 'rank_min 不能大于 rank_max。');
  }

  const filter: JsonRecord = { nsfw: false };
  if (args.subject_type !== undefined) filter.type = [args.subject_type];
  if (args.tags?.length) filter.tag = args.tags;
  if (args.meta_tags?.length) filter.meta_tags = args.meta_tags;

  const airDate: string[] = [];
  if (args.air_date_min) airDate.push(`>=${args.air_date_min}`);
  if (args.air_date_max) airDate.push(`<=${args.air_date_max}`);
  if (airDate.length) filter.air_date = airDate;

  const rating: string[] = [];
  if (args.rating_min !== undefined) rating.push(`>=${args.rating_min}`);
  if (args.rating_max !== undefined) rating.push(`<=${args.rating_max}`);
  if (rating.length) filter.rating = rating;

  const ratingCount: string[] = [];
  if (args.rating_count_min !== undefined) ratingCount.push(`>=${args.rating_count_min}`);
  if (args.rating_count_max !== undefined) ratingCount.push(`<=${args.rating_count_max}`);
  if (ratingCount.length) filter.rating_count = ratingCount;

  const rank: string[] = [];
  if (args.rank_min !== undefined) rank.push(`>=${args.rank_min}`);
  if (args.rank_max !== undefined) rank.push(`<=${args.rank_max}`);
  if (rank.length) filter.rank = rank;

  const raw = asRecord(
    await client.v0('/v0/search/subjects', {
      method: 'POST',
      query: { limit: args.limit, offset: args.offset },
      body: { keyword: args.keyword, sort: args.sort, filter },
      signal
    })
  );

  const data = asArray(raw.data).map(item => formatSubjectSummary(item));
  const total = typeof raw.total === 'number' ? raw.total : null;
  const typeCounts = data.reduce<Record<string, number>>((counts, item) => {
    const label = item.typeLabel ?? '其他';
    counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});

  return {
    kind: 'subject_search',
    visibility: 'public_sfw',
    data,
    typeCounts,
    sourceQuery: args.keyword,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: total !== null ? 'estimated' : 'unknown'
    })
  };
}

/** 人物搜索：关键词必填，可附带职业筛选。 */
export async function handleSearchPersons(
  client: BangumiClient,
  args: {
    keyword: string;
    career?:
      | ('producer' | 'mangaka' | 'artist' | 'seiyu' | 'writer' | 'illustrator' | 'actor')[]
      | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'person_search'>> {
  const body: JsonRecord = {
    keyword: args.keyword,
    ...(args.career?.length ? { filter: { career: args.career } } : {})
  };
  const raw = asRecord(
    await client.v0('/v0/search/persons', {
      method: 'POST',
      query: { limit: args.limit, offset: args.offset },
      body,
      signal
    })
  );
  const data = asArray(raw.data).map(item => formatPersonSummary(item));
  const total = typeof raw.total === 'number' ? raw.total : null;
  return {
    kind: 'person_search',
    data,
    sourceQuery: args.keyword,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: total !== null ? 'estimated' : 'unknown'
    })
  };
}

/** 角色搜索：关键词必填。 */
export async function handleSearchCharacters(
  client: BangumiClient,
  args: { keyword: string; limit: number; offset: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'character_search'>> {
  const raw = asRecord(
    await client.v0('/v0/search/characters', {
      method: 'POST',
      query: { limit: args.limit, offset: args.offset },
      body: { keyword: args.keyword, filter: { nsfw: false } },
      signal
    })
  );
  const data = asArray(raw.data).map(item => formatCharacterSummary(item));
  const total = typeof raw.total === 'number' ? raw.total : null;
  return {
    kind: 'character_search',
    visibility: 'public_sfw',
    data,
    sourceQuery: args.keyword,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: total !== null ? 'estimated' : 'unknown'
    })
  };
}
