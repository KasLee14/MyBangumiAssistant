/**
 * update_subscription_rule 输入契约
 *
 * 职责：声明要保存规则的订阅与规则字段。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { subscriptionRuleShape } from '../../../lib/subscription.js';

export const schema = {
  bgmId: z.number().int().min(1).max(10_000_000).describe('Bangumi 条目 ID；必须是已订阅作品'),
  ...subscriptionRuleShape
} as const;
