/**
 * get_subject_relations 的声明与实现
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
  name: 'get_subject_relations',
  description: "分页查询作品的关联作品及关系，返回本页和真实总数。",
  inputSchema: closed({ subject_id: id, ...relationPage }, ["subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const raw = await ctx.readResource(`/v0/subjects/${Number(args.subject_id)}/subjects`, {}, context, signal);
  const capture = ctx.relationCapture.getStore();
  if (capture && Array.isArray(raw)) capture.raw = raw;
  const page = ctx.relationPage(raw, Number(args.limit ?? 20), Number(args.offset ?? 0));
  return capture && ctx.hasNsfw(raw) ? { ...page, nsfw: true } : page;
};
