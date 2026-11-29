/**
 * get_subject_characters 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, relationPage } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_subject_characters',
  description: "分页查询作品的角色，返回本页和真实总数。",
  inputSchema: closed({ subject_id: id, ...relationPage }, ["subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.relationPage(await ctx.readResource(`/v0/subjects/${Number(args.subject_id)}/characters`, {}, context, signal), Number(args.limit ?? 20), Number(args.offset ?? 0));
