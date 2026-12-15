/**
 * get_calendar 输入契约
 *
 * 职责：声明每日放送的星期与每日条数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  weekday: z
    .number()
    .int()
    .min(1)
    .max(7)
    .optional()
    .describe('星期几（1=周一 … 7=周日）；不传则返回整周'),
  limit: z.number().int().min(1).max(50).default(20).describe('每天最多条数，默认 20')
} as const;
