/**
 * browse 工具
 *
 * 职责：无关键词发现（每日放送表 / 分类年月排行）；契约、模式互斥与分派都在这里。
 * 边界：HTTP 与字段投影在 utils/bangumi；这里只决定查哪个上游。
 */
import type { JsonRecord, BangumiClient } from '../../../utils/bangumi/index.js';
import { BangumiError, asArray, asRecord, buildPageMeta, formatSubjectSummary } from '../../../utils/bangumi/index.js';
import * as z from 'zod';
import { defineTool, rejectUnexpectedFields, SUBJECT_TYPE } from '../../lib/contract.js';

const schema = {
  mode: z.enum(['calendar', 'catalog']).describe('浏览模式：calendar(当季每日放送) / catalog(按分类/年月/排行浏览)'),
  weekday: z.number().int().min(1).max(7).optional().describe('仅 mode=calendar 可用：星期几（1=周一 … 7=周日）'),
  subject_type: SUBJECT_TYPE.optional().describe('仅 mode=catalog 必填：1书籍/2动画/3音乐/4游戏/6三次元'),
  cat: z
    .number()
    .int()
    .optional()
    .describe(
      '仅 mode=catalog 可用：书籍(1001漫画/1002小说/1003画集/0其他)；动画(1TV/2OVA/3剧场版/5WEB/0其他)；游戏(4001游戏/4002软件/4003扩展包/4005桌游/0其他)；三次元(1日剧/2欧美剧/3华语剧/6001电视剧/6002电影/6003演出/6004综艺/0其他)',
    ),
  series: z.boolean().optional().describe('仅 mode=catalog 且书籍有效：是否仅看系列主条目'),
  platform: z.string().max(50).optional().describe('仅 mode=catalog 且游戏有效：平台（如 PC/Switch/PS5）'),
  sort: z.enum(['date', 'rank']).optional().describe('仅 mode=catalog 可用，默认 rank：date(日期) / rank(排名)'),
  year: z.number().int().min(1800).max(2200).optional().describe('仅 mode=catalog 可用：年份'),
  month: z.number().int().min(1).max(12).optional().describe('仅 mode=catalog 可用：月份（需配合 year）'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（mode=calendar 时表示每天最多条数），默认 20'),
  offset: z.number().int().min(0).max(10000).optional().describe('仅 mode=catalog 可用：分页偏移量，默认 0'),
} as const;

export const browseTool = defineTool({
  name: 'browse',
  description:
    '无关键词发现 Bangumi 条目：mode="calendar" 查看当季每日放送表；mode="catalog" 按作品类型、分类、年月、平台和排行浏览列表。',
  presentation: { title: '浏览', family: 'calendar', summaryKeys: ['mode'] },
  input: schema,
  async execute(client, args, signal) {
    if (args.mode === 'calendar') {
      rejectUnexpectedFields(
        'browse(mode="calendar")',
        {
          subject_type: args.subject_type,
          cat: args.cat,
          series: args.series,
          platform: args.platform,
          sort: args.sort,
          year: args.year,
          month: args.month,
          offset: args.offset,
        },
        '每日放送仅支持 weekday 和 limit；若需按分类/年月/排行浏览，请设 mode="catalog"。',
      );
      return handleGetCalendar(client, { weekday: args.weekday, limit_per_day: args.limit }, signal);
    }
    rejectUnexpectedFields('browse(mode="catalog")', { weekday: args.weekday }, 'weekday 仅用于 mode="calendar" 每日放送。');
    if (args.subject_type === undefined) {
      throw new BangumiError('INVALID_INPUT', 'browse(mode="catalog") 必须提供 subject_type（1书籍/2动画/3音乐/4游戏/6三次元）。');
    }
    return handleBrowseSubjects(
      client,
      {
        subject_type: args.subject_type,
        cat: args.cat,
        series: args.series,
        platform: args.platform,
        sort: args.sort ?? 'rank',
        year: args.year,
        month: args.month,
        limit: args.limit,
        offset: args.offset ?? 0,
      },
      signal,
    );
  },
});

export async function handleGetCalendar(
  client: BangumiClient,
  args: { weekday?: number | undefined; limit_per_day: number },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = asArray(await client.v0('/calendar', { signal }));
  const days = raw
    .map((entry) => {
      const row = asRecord(entry);
      const weekday = asRecord(row.weekday);
      const allItems = asArray(row.items);
      const sliced = allItems.slice(0, args.limit_per_day).map((item) => formatSubjectSummary(item));
      return {
        weekday: {
          id: weekday.id ?? null,
          cn: weekday.cn ?? null,
          ja: weekday.ja ?? null,
          en: weekday.en ?? null,
        },
        total: allItems.length,
        returnedCount: sliced.length,
        truncated: allItems.length > sliced.length,
        subjects: sliced,
      };
    })
    .filter((day) => args.weekday === undefined || day.weekday.id === args.weekday);

  return { kind: 'calendar', days };
}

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
): Promise<JsonRecord> {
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
