/**
 * search 输入契约
 *
 * 职责：声明搜索目标、关键词、作品筛选条件与分页参数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { SUBJECT_TYPE } from '../../../lib/contract.js';

const CAREER_ENUM = z.enum([
  'producer',
  'mangaka',
  'artist',
  'seiyu',
  'writer',
  'illustrator',
  'actor'
]);

export const schema = {
  target: z
    .enum(['subject', 'person', 'character'])
    .describe('搜索目标类型：subject(作品) / person(人物/公司) / character(角色)'),
  keyword: z
    .string()
    .max(300)
    .describe('搜索关键词（target=subject 时可为空字符串以纯条件筛选；person/character 必填非空）'),
  subject_type: SUBJECT_TYPE.optional().describe('仅 target=subject 可用'),
  sort: z
    .enum(['match', 'heat', 'rank', 'score'])
    .optional()
    .describe(
      '仅 target=subject 可用，默认 match：match(相关度)/heat(热度)/rank(排名)/score(评分)'
    ),
  tags: z
    .array(z.string().min(1).max(100))
    .max(10)
    .optional()
    .describe('仅 target=subject 可用：用户标签（同时满足）'),
  meta_tags: z
    .array(z.string().min(1).max(100))
    .max(10)
    .optional()
    .describe('仅 target=subject 可用：公共元标签（支持 -标签 排除）'),
  rating_min: z.number().min(0).max(10).optional().describe('仅 target=subject 可用：最低评分'),
  rating_max: z.number().min(0).max(10).optional().describe('仅 target=subject 可用：最高评分'),
  rating_count_min: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('仅 target=subject 可用：最少评分人数'),
  rating_count_max: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('仅 target=subject 可用：最多评分人数'),
  rank_min: z.number().int().min(1).optional().describe('仅 target=subject 可用：排名起始（>=1）'),
  rank_max: z.number().int().min(1).optional().describe('仅 target=subject 可用：排名上限'),
  air_date_min: z
    .string()
    .optional()
    .describe('仅 target=subject 可用：发售/放送起始日期（YYYY-MM-DD）'),
  air_date_max: z
    .string()
    .optional()
    .describe('仅 target=subject 可用：发售/放送截止日期（YYYY-MM-DD）'),
  career: z
    .array(CAREER_ENUM)
    .max(7)
    .optional()
    .describe(
      '仅 target=person 可用：职业筛选（producer/mangaka/artist/seiyu/writer/illustrator/actor）'
    ),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0')
} as const;
