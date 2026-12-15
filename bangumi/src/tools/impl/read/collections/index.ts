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
    '查询 Bangumi 用户的公开作品收藏列表（无需登录）。省略 username 时用本机设置的本人账号；支持分页、按状态筛选和按中文名/原名跨页查询。用户说“动画”时传 subject_type=2。',
  presentation: { title: '读取收藏', summaryKeys: ['username', 'query'] },
  input: schema,
  api: collectionsApi,
  results: ['user_collections'],
  execute
});
