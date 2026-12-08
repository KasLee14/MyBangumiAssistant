/**
 * get_user_collections 输入契约
 *
 * 职责：声明用户名、作品类型、收藏状态与分页。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { SUBJECT_TYPE } from '../../../lib/contract.js';

export const schema = {
  username: z
    .string()
    .max(100)
    .describe('Bangumi 公开用户名（仅字母/数字/下划线）或数字 UID；匿名模式不支持 "-"'),
  subject_type: SUBJECT_TYPE.optional(),
  collection_type: z
    .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .optional()
    .describe('收藏状态：1=想看/读/听/玩, 2=看过/读/听/玩, 3=在看/读/听/玩, 4=搁置, 5=抛弃'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0')
} as const;
