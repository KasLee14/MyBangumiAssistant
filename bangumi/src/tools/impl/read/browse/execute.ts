/**
 * browse 执行
 *
 * 职责：每日放送与分类浏览两条上游分派，供两个工具共用。
 * 边界：模式互斥已由各自的 schema 表达；HTTP 与字段投影在 utils/bangumi。
 */
import type { SubjectSummary, ToolResultOf } from '@bgm/contract';
import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import { BangumiError, asArray, asRecord, buildPageMeta, formatSubjectSummary } from '../../../../utils/bangumi/index.js';

/** 每日放送：取整周后按 weekday 与每日条数过滤。 */
export async function handleGetCalendar(
  client: BangumiClient,
  args: { weekday?: number | undefined; limit_per_day: number },
  signal?: AbortSignal,
): Promise<ToolResultOf<'calendar'>> {
  const raw = asArray(await client.v0('/calendar', { signal }));
  const days = raw
    .map((entry) => {
      const row = asRecord(entry);
      const weekday = asRecord(row.weekday);
      const allItems = asArray(row.items);
      const sliced = allItems.slice(0, args.limit_per_day).map((item) => formatSubjectSummary(item));
      return {
        weekday: {
          id: typeof weekday.id === 'number' ? weekday.id : null,
          cn: typeof weekday.cn === 'string' ? weekday.cn : null,
          ja: typeof weekday.ja === 'string' ? weekday.ja : null,
          en: typeof weekday.en === 'string' ? weekday.en : null,
        },
        total: allItems.length,
        returnedCount: sliced.length,
        truncated: allItems.length > sliced.length,
        subjects: sliced,
      };
    })
    .filter((day) => args.weekday === undefined || day.weekday.id === args.weekday);

  const now = new Date();
  return {
    kind: 'calendar',
    asOf: now.toISOString(),
    season: seasonOf(now),
    airDateRange: airDateRangeOf(days),
    days,
  };
}

/** 按日期取季度标签 */
function seasonOf(date: Date): string {
  const quarter = ['冬', '春', '夏', '秋'][Math.floor(date.getMonth() / 3)] ?? '';
  return `${date.getFullYear()} 年${quarter}季`;
}

/** 返回条目首播日的最小与最大值 */
function airDateRangeOf(days: { subjects: SubjectSummary[] }[]): { min: string; max: string } | null {
  const dates = days
    .flatMap((day) => day.subjects.map((subject) => subject.date))
    .filter((date): date is string => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  const min = dates[0];
  const max = dates[dates.length - 1];
  return min !== undefined && max !== undefined ? { min, max } : null;
}

/** 分类浏览：按类型、分类、年月与排序取一页。 */
export async function handleBrowseSubjects(
  client: BangumiClient,
  args: {
    subject_type: 1 | 2 | 3 | 4 | 6;
    cat?: number | undefined;
    series?: boolean | undefined;
    platform?: string | undefined;
    sort: 'date' | 'rank';
    year?: number | undefined;
    month?: number | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal,
): Promise<ToolResultOf<'subject_browse'>> {
  if (args.month !== undefined && args.year === undefined) {
    throw new BangumiError('INVALID_INPUT', '指定 month 时必须同时提供 year。');
  }
  const raw = asRecord(
    await client.v0('/v0/subjects', {
      query: {
        type: args.subject_type,
        cat: args.cat,
        series: args.series,
        platform: args.platform,
        sort: args.sort,
        year: args.year,
        month: args.month,
        limit: args.limit,
        offset: args.offset,
      },
      signal,
    }),
  );

  const data = asArray(raw.data).map((item) => formatSubjectSummary(item));
  const total = typeof raw.total === 'number' ? raw.total : null;

  return {
    kind: 'subject_browse',
    visibility: 'public_sfw',
    data,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: total !== null ? 'exact' : 'unknown',
    }),
  };
}
