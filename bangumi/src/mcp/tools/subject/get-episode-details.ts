/**
 * get_episode_details 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_episode_details',
  description: "获取公开章节详情和所属作品。",
  inputSchema: closed({ episode_id: id }, ["episode_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.readResource(`/v0/episodes/${Number(args.episode_id)}`, {}, context, signal);
