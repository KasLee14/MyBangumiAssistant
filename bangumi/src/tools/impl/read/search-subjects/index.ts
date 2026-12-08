/**
 * search_subjects 工具
 *
 * 职责：声明作品搜索工具的身份与呈现规格。
 * 边界：参数契约在 schema.ts，执行在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { searchSubjectsApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const searchSubjectsTool = defineTool({
  name: 'search_subjects',
  description:
    '按关键词搜索 Bangumi 作品，可叠加类型、标签、评分、排名与放送日期筛选。匿名公开模式不包含 NSFW（R18）条目。',
  presentation: { title: '作品搜索', family: 'search', summaryKeys: ['keyword'] },
  input: schema,
  api: searchSubjectsApi,
  results: ['subject_search'],
  execute
});
