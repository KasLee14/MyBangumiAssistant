/**
 * search 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { searchApi } from './api.js';

export const searchTool = defineTool({
  name: 'search',
  description:
    '按关键词搜索 Bangumi 作品（subject）、现实人物/公司（person）或虚构角色（character）。匿名公开模式不包含 NSFW（R18）条目。',
  presentation: { title: '搜索', family: 'search', summaryKeys: ['keyword', 'target'] },
  input: schema,
  api: searchApi,
  results: ['subject_search', 'person_search', 'character_search'],
  execute,
});
