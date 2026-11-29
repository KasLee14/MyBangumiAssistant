/**
 * continue_subject_query 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { continueSubjectQueryInputSchema } from '../../contract/read/continuation-contract.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj } from '../../contract/value.js';
import { planRead } from '../read/lib/read-routing.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'continue_subject_query',
  description: "以候选引用和page.nextCursor继续原查询；宿主恢复条件与字段，可调整视图和窗口大小。实际候选结果在result内。",
  inputSchema: continueSubjectQueryInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const binding = ctx.candidateBinding(context, String(args.candidate_ref));
  const display = {
    ...(args.response_view === undefined ? {} : { response_view: args.response_view as 'page' | 'reference' }),
    ...(args.limit === undefined ? {} : { limit: Number(args.limit) }),
  };
  const plan = String(args.cursor).startsWith('rc_')
    ? ctx.relations.continuation(String(args.candidate_ref), String(args.cursor), binding, display)
    : ctx.candidates.continuation(String(args.candidate_ref), String(args.cursor), binding, display);
  const originalRoute = planRead(plan.tool, plan.request);
  if (originalRoute.requiresIdentity && !context.account) throw new AppError('BGM_AUTH_REQUIRED', '原阶段的本人范围需要匹配账户，不能匿名继续。');
  if (originalRoute.requiresNsfw) await ctx.nsfw(context, signal, true);
  const result = await ctx.dispatch(plan.tool, plan.request, context, signal);
  return { schemaVersion: 1, kind: 'candidate_continuation', ...plan, result: { ...obj(result), accessContext: context }, scope: { ...args } };
};
