/**
 * prepare_candidate_output 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { candidateOutputInputSchema } from '../../contract/candidate/candidate-output-contract.js';
import { readTool } from '../tool-kit.js';
import { AppError, diagnosedError } from '../../../support/errors.js';
import { createErrorDiagnostic } from '../../../support/error-diagnostic.js';
import { candidatePresentationSet } from './lib/candidate-presentation.js';
import { prepareCandidateOutput } from './lib/candidate-output.js';
import { effectiveCandidateOutputArgs, type CandidateOutputArgs } from '../../contract/candidate/candidate-output-contract.js';
import type { CandidateLineageResponse } from '../../contract/relation/relation-contract.js';
import type { CandidateBinding } from '../../contract/candidate/candidate-store.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'prepare_candidate_output',
  description: "可选的缓存结果展示工具，生成合法表格或作品卡片presentation；不取网络资料。超过单次容量时返回分页位置，可继续交付同一结果集合。",
  inputSchema: candidateOutputInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const binding = ctx.candidateBinding(context, String(args.candidate_ref));
  const set = ctx.candidates.get(String(args.candidate_ref), binding);
  if (set.requiresNsfw || set.rows.some(row => row.requiresNsfw || row.facts.nsfw === true)) {
    await ctx.nsfw(context, signal, true);
    if (!context.account || context.nsfw.allowed !== true || context.nsfw.preference === false) throw new AppError('NSFW_SCOPE_CHANGED', '展示快照的NSFW权限已改变。');
  }
  if (set.refRole === 'working' && set.resultRef && set.qualification?.complete === true && set.qualification.remainingCount === 0 && !set.continuation) {
    throw diagnosedError(new AppError('CANDIDATE_STAGE_INCOMPLETE', '准备展示需要本层已通过结果引用；请使用对应resultRef。'), createErrorDiagnostic({
      code: 'CANDIDATE_STAGE_INCOMPLETE', origin: 'domain', stage: 'input', operation: 'prepare_candidate_output', reason: 'candidate_result_reference_required',
      issues: [{ path: '/candidate_ref', rule: 'result_reference', message: '请使用本层已通过结果引用。', expected: set.resultRef }],
      evidence: { subjectCount: set.rows.length },
    }));
  }
  const effective = effectiveCandidateOutputArgs(args as unknown as CandidateOutputArgs);
  const checked = candidatePresentationSet(ctx.candidates, String(args.candidate_ref), binding, context, effective.completion_scope);
  const lineage = (ref: string, ids: number[], owner: CandidateBinding) => {
    const data: CandidateLineageResponse['data'] = [];
    for (let index = 0; index < ids.length; index += 100) data.push(...ctx.relations.readLineage({
      candidate_ref: ref, subject_ids: ids.slice(index, index + 100), limit: 100,
    }, owner, context).data);
    return data;
  };
  if (effective.format === 'subject_cards' && effective.card_fields.includes('image')) {
    for (const row of checked.rows) if (!row.facts.image) {
      const patch = await ctx.candidateReads(context, binding).load(row, ['image'], [], signal);
      ctx.candidates.cacheResourceFacts(binding, { id: row.id, ...patch });
    }
  }
  return prepareCandidateOutput(ctx.candidates, args as unknown as CandidateOutputArgs, binding, context, lineage);
};
