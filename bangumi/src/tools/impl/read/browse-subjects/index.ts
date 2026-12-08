/**
 * browse_subjects 工具
 *
 * 职责：声明分类浏览工具的身份与呈现规格。
 * 边界：参数契约在 schema.ts，执行在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { browseSubjectsApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const browseSubjectsTool = defineTool({
  name: 'browse_subjects',
  description:
    '没有关键词时，按作品类型、分类、年月或排行浏览 Bangumi 条目。匿名公开模式不包含 NSFW（R18）条目。',
  presentation: { title: '分类浏览', family: 'list', summaryKeys: ['subject_type', 'year'] },
  input: schema,
  api: browseSubjectsApi,
  results: ['subject_browse'],
  execute
});
