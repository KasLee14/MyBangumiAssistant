/**
 * get_daily_broadcast 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, relationPage } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_daily_broadcast',
  description: "获取按星期组织的公开放送日历，每天分别分页并标明完整性；它是周计划，不能据此声称今天某集已播出。",
  inputSchema: closed(relationPage),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const calendar = await ctx.readResource('/calendar', {}, context, signal);
  if (!Array.isArray(calendar)) throw new AppError('INVALID_RESPONSE', '放送日历必须按星期组织。');
  const limit = Number(args.limit ?? 30), offset = Number(args.offset ?? 0);
  const data = calendar.map(raw => { const day = obj(raw); const page = ctx.relationPage(day.items, limit, offset); return { ...day, items: page.data, total: page.total, limit, offset, nextOffset: page.nextOffset, complete: page.complete }; });
  return { data, limit, offset, complete: data.every(day => day.complete), kind: 'weekly_schedule' };
};
