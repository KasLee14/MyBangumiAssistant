/**
 * get_calendar 工具
 *
 * 职责：声明每日放送工具的身份与呈现规格。
 * 边界：参数契约在 schema.ts，执行在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { getCalendarApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const getCalendarTool = defineTool({
  name: 'get_calendar',
  description:
    '取 Bangumi 当季每日放送表，可按星期聚焦到某一天。匿名公开模式不包含 NSFW（R18）条目。',
  presentation: { title: '每日放送', family: 'calendar', summaryKeys: ['weekday'] },
  input: schema,
  api: getCalendarApi,
  results: ['calendar'],
  execute
});
