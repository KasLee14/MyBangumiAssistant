/**
 * manage_subscription 输入契约
 *
 * 职责：声明加/删订阅与条目信息。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  action: z.enum(['add', 'remove']).describe('add=加入订阅，remove=移除订阅'),
  bgmId: z.number().int().min(1).max(10_000_000).describe('Bangumi 条目 ID'),
  name: z.string().max(200).optional().describe('原名；缺省时留空'),
  nameCn: z.string().max(200).optional().describe('中文名；缺省时留空'),
  image: z.string().max(2048).optional().describe('封面地址；缺省时留空'),
} as const;
