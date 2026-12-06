/**
 * get_subscriptions 输入契约
 *
 * 职责：声明是否顺带刷新与刷新条数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  refresh: z.boolean().default(false).describe('是否先向 AniBT 刷新一部分订阅的最新资源'),
  limit: z.number().int().min(1).max(30).default(10).describe('刷新条数（1-30，默认 10）'),
} as const;
