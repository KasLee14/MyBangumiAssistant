/**
 * check_subscription 输入契约
 *
 * 职责：声明要立即检查的订阅条目。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  bgmId: z.number().int().min(1).max(10_000_000).describe('已订阅作品的 Bangumi 条目 ID')
} as const;
