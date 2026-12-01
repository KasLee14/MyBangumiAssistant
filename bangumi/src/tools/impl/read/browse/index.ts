/**
 * browse 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { browseApi } from './api.js';

export const browseTool = defineTool({
  name: 'browse',
  description:
    '无关键词发现 Bangumi 条目：mode="calendar" 查看当季每日放送表；mode="catalog" 按作品类型、分类、年月、平台和排行浏览列表。',
  presentation: { title: '浏览', family: 'calendar', summaryKeys: ['mode'] },
  input: schema,
  api: browseApi,
  results: ['calendar', 'subject_browse'],
  execute,
});
