/**
 * get_candidate_lineage 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { candidateLineageInputSchema } from '../../contract/relation/relation-contract.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_candidate_lineage',
  description: "按候选引用分页读取关联作品的已核实直接父边及缓存名称；subject_ids可限定需要回溯的本集合成员。多跳每次只回溯当前一跳，原始关系图留在宿主。",
  inputSchema: candidateLineageInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const binding = ctx.candidateBinding(context, String(args.candidate_ref));
  if (ctx.candidates.peekBinding(String(args.candidate_ref), binding.turnId).requiresNsfw) {
    await ctx.nsfw(context, signal, true);
    if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '回溯快照的NSFW权限已改变。');
  }
  return ctx.relations.readLineage(args, binding, context);
};
