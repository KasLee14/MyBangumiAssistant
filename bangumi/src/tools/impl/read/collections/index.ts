/**
 * get_user_collections 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { collectionsApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const collectionsTool = defineTool({
  name: 'get_user_collections',
  description:
    '查询指定 Bangumi 用户名的公开作品收藏列表（无需登录，仅返回该用户公开可见的收藏）。用户说“动画”时传 subject_type=2。',
  presentation: { title: '读取收藏', family: 'list', summaryKeys: ['username'] },
  input: schema,
  api: collectionsApi,
  results: ['user_collections'],
  execute
});
