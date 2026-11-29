/**
 * expand_subject_relations 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { relationInputSchema } from '../../contract/relation/relation-contract.js';
import { readTool } from '../tool-kit.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'expand_subject_relations',
  description: "从父候选批量展开关联作品；parent_filter筛父，filter筛目标，按作品ID去重并保留父边。fields读取目标的必要资料，分页用continue_subject_query。",
  inputSchema: relationInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.expandCandidates(args, context, signal);
