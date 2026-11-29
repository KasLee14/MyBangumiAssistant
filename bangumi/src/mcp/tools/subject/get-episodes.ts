/**
 * get_episodes 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, episodeType, id, int, page } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_episodes',
  description: "分页读取公开章节；放送日期不表示个人观看状态。",
  inputSchema: closed({
      subject_id: id,
      episode_type: episodeType,
      ...page,
      limit: int(1, 100, { default: 100 }),
    }, ["subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.readResource('/v0/episodes', { query: compact({ subject_id: args.subject_id, type: args.episode_type, limit: Number(args.limit ?? 100), offset: Number(args.offset ?? 0) }) }, context, signal);
