/**
 * search_persons 输入契约
 *
 * 职责：声明人物搜索的关键词与职业筛选。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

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
  keyword: z.string().min(1).max(300).describe('搜索关键词（必填非空）'),
  career: z
    .array(CAREER_ENUM)
    .max(7)
    .optional()
    .describe('职业筛选：producer/mangaka/artist/seiyu/writer/illustrator/actor'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0')
} as const;
