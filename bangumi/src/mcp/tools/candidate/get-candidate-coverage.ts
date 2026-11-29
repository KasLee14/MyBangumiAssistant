/**
 * get_candidate_coverage 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { candidateCoverageInputSchema } from '../../contract/candidate/candidate-contract.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { CandidateQuery } from '../../contract/candidate/candidate-query.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_candidate_coverage',
  description: "按coverage_ref分页读取候选来源覆盖明细；常规续查使用工具默认紧凑摘要，只有追查具体缺口时取明细。引用仅当前读取任务有效。",
  inputSchema: candidateCoverageInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const stored = ctx.candidates.peekCoverageBinding(String(args.coverage_ref), ctx.candidateOwner());
  if (stored.requiresNsfw) {
    await ctx.nsfw(context, signal, true);
    if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '覆盖快照的NSFW权限已改变。');
  }
  return new CandidateQuery(ctx.candidates, { loadFacts: async () => ({ facts: {} }) }).readCoverage(args, { ...stored.binding, accountId: context.account?.id ?? null }, context);
};
