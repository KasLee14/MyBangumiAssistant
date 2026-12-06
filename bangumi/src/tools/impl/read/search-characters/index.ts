/**
 * search_characters 工具
 *
 * 职责：声明角色搜索工具的身份与呈现规格。
 * 边界：参数契约在 schema.ts，执行在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { searchCharactersApi } from './api.js';

export const searchCharactersTool = defineTool({
  name: 'search_characters',
  description: '按关键词搜索 Bangumi 虚构角色。匿名公开模式不包含 NSFW 角色。',
  presentation: { title: '角色搜索', family: 'search', summaryKeys: ['keyword'] },
  input: schema,
  api: searchCharactersApi,
  results: ['character_search'],
  execute,
});
