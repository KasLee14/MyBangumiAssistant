/**
 * browse 输入契约
 *
 * 职责：声明每日放送与分类浏览两种模式的参数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { SUBJECT_TYPE } from '../../../lib/contract.js';

export const schema = {
  mode: z
    .enum(['calendar', 'catalog'])
    .describe('浏览模式：calendar(当季每日放送) / catalog(按分类/年月/排行浏览)'),
  weekday: z
    .number()
    .int()
    .min(1)
    .max(7)
    .optional()
    .describe('仅 mode=calendar 可用：星期几（1=周一 … 7=周日）'),
  subject_type: SUBJECT_TYPE.optional().describe(
    '仅 mode=catalog 必填：1书籍/2动画/3音乐/4游戏/6三次元'
  ),
  cat: z
    .number()
    .int()
    .optional()
    .describe(
      '仅 mode=catalog 可用：书籍(1001漫画/1002小说/1003画集/0其他)；动画(1TV/2OVA/3剧场版/5WEB/0其他)；游戏(4001游戏/4002软件/4003扩展包/4005桌游/0其他)；三次元(1日剧/2欧美剧/3华语剧/6001电视剧/6002电影/6003演出/6004综艺/0其他)'
    ),
  series: z.boolean().optional().describe('仅 mode=catalog 且书籍有效：是否仅看系列主条目'),
  platform: z
    .string()
    .max(50)
    .optional()
    .describe('仅 mode=catalog 且游戏有效：平台（如 PC/Switch/PS5）'),
  sort: z
    .enum(['date', 'rank'])
    .optional()
    .describe('仅 mode=catalog 可用，默认 rank：date(日期) / rank(排名)'),
  year: z.number().int().min(1800).max(2200).optional().describe('仅 mode=catalog 可用：年份'),
  month: z
    .number()
    .int()
    .min(1)
    .max(12)
    .optional()
    .describe('仅 mode=catalog 可用：月份（需配合 year）'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(20)
    .describe('每页条数（mode=calendar 时表示每天最多条数），默认 20'),
  offset: z
    .number()
    .int()
    .min(0)
    .max(10000)
    .optional()
    .describe('仅 mode=catalog 可用：分页偏移量，默认 0')
} as const;
