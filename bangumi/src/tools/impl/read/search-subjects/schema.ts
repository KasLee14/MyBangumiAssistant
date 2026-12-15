/**
 * search_subjects 输入契约
 *
 * 职责：声明作品搜索的关键词与筛选条件。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { SUBJECT_TYPE } from '../../../lib/contract.js';

export const schema = {
  exclude_collected: z
    .boolean()
    .optional()
    .describe('本人个性化推荐传 true，过滤已看、在看、搁置与抛弃，wishIds 为想看'),
  keyword: z.string().max(300).describe('搜索关键词；可为空字符串，做纯条件筛选'),
  subject_type: SUBJECT_TYPE.optional().describe('作品类型：1书籍/2动画/3音乐/4游戏/6三次元'),
  sort: z
    .enum(['match', 'heat', 'rank', 'score'])
    .optional()
    .describe('排序，默认 match：match(相关度)/heat(热度)/rank(排名)/score(评分)'),
  tags: z.array(z.string().min(1).max(100)).max(10).optional().describe('用户标签（同时满足）'),
  meta_tags: z
    .array(z.string().min(1).max(100))
    .max(10)
    .optional()
    .describe('公共元标签（支持 -标签 排除）'),
  rating_min: z.number().min(0).max(10).optional().describe('最低评分'),
  rating_max: z.number().min(0).max(10).optional().describe('最高评分'),
  rating_count_min: z.number().int().min(0).optional().describe('最少评分人数'),
  rating_count_max: z.number().int().min(0).optional().describe('最多评分人数'),
  rank_min: z.number().int().min(1).optional().describe('排名起始（>=1）'),
  rank_max: z.number().int().min(1).optional().describe('排名上限'),
  air_date_min: z.string().optional().describe('放送/发售起始日期（YYYY-MM-DD）'),
  air_date_max: z.string().optional().describe('放送/发售截止日期（YYYY-MM-DD）'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0')
} as const;
