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
    '公开收藏，默认本人。推荐用 preferences，批量核对用 ids，名称用 query，动画 subject_type=2。',
  presentation: { title: '读取收藏', summaryKeys: ['username', 'query'] },
  input: schema,
  api: collectionsApi,
  results: ['user_collections'],
  execute
});
