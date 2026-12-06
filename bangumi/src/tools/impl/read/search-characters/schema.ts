/**
 * search_characters 输入契约
 *
 * 职责：声明角色搜索的关键词与分页参数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  keyword: z.string().min(1).max(300).describe('搜索关键词（必填非空）'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
} as const;
