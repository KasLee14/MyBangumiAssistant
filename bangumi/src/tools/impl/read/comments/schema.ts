/**
 * get_subject_comments 输入契约
 *
 * 职责：声明作品 ID、分页与单条字数上限。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  subject_id: z.number().int().min(1).describe('Bangumi 作品 ID'),
  limit: z.number().int().min(1).max(20).default(10).describe('每页返回条数（1-20，默认 10）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
  max_comment_chars: z
    .number()
    .int()
    .min(50)
    .max(2000)
    .default(400)
    .describe('单条吐槽最大字符数，默认 400')
} as const;
