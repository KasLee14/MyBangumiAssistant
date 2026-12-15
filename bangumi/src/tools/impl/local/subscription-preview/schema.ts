/**
 * preview_subscription 输入契约
 *
 * 职责：声明预览规则所需的作品与规则字段。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { subscriptionRuleShape } from '../../../lib/subscription.js';

export const schema = {
  bgmId: z.number().int().min(1).max(10_000_000).describe('Bangumi 条目 ID'),
  ...subscriptionRuleShape
} as const;
