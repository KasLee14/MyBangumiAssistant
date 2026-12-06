/**
 * search_persons 工具
 *
 * 职责：声明人物搜索工具的身份与呈现规格。
 * 边界：参数契约在 schema.ts，执行在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { searchPersonsApi } from './api.js';

export const searchPersonsTool = defineTool({
  name: 'search_persons',
  description: '按关键词搜索 Bangumi 现实人物与公司，可按职业筛选。匿名公开模式不包含 NSFW 条目。',
  presentation: { title: '人物搜索', family: 'search', summaryKeys: ['keyword'] },
  input: schema,
  api: searchPersonsApi,
  results: ['person_search'],
  execute,
});
