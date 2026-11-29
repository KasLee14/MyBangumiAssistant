/**
 * get_episode_revision 的声明与实现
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
  name: 'get_episode_revision',
  description: "获取一条公开编辑历史详情。",
  inputSchema: closed({ revision_id: id }, ["revision_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.readResource(`/v0/revisions/episodes/${Number(args.revision_id)}`, {}, context, signal);
