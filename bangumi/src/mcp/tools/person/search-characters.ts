/**
 * search_characters 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, closed, page, text } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { obj, compact } from '../../contract/value.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'search_characters',
  description: "搜索角色，返回结构化分页结果。",
  inputSchema: closed({ keyword: text(300, 1), ...page, nsfw_filter: boolean }, ["keyword"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const body = compact({ keyword: args.keyword, sort: args.sort, filter: compact({ nsfw: args.nsfw_filter }) });
  return ctx.searchPage('search_characters', args, body, context, signal);
};
