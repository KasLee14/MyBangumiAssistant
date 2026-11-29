/**
 * get_user_collections 工具
 *
 * 职责：读指定用户名的公开收藏；契约与分派都在这里。
 * 边界：仅匿名公开数据；私有收藏与账户凭据没有入口。
 */
import * as z from 'zod';
import { handleGetUserCollections } from '../../utils/bangumi/handlers.js';
import { defineTool, SUBJECT_TYPE } from '../lib/contract.js';

const schema = {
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
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
} as const;

export const collectionsTool = defineTool({
  name: 'get_user_collections',
  description: '查询指定 Bangumi 用户名的公开作品收藏列表（无需登录，仅返回该用户公开可见的收藏）。',
  presentation: { title: '读取收藏', family: 'list', summaryKeys: ['username'] },
  input: schema,
  async execute(client, args, signal) {
    return handleGetUserCollections(client, args, signal);
  },
});
