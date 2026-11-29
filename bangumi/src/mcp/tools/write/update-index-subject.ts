/**
 * update_index_subject 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, int, text } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact } from '../../contract/value.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'update_index_subject',
  description: "修改本账户目录中作品的短评或顺序，保留另一字段。",
  inputSchema: closed({
      index_id: id,
      subject_id: id,
      comment: text(2000),
      order: int(0, 1000000),
    }, ["index_id", "subject_id"]),
});


export const execute: WriteExecute = async (ctx, args, invocation, signal) => {
  const { guard, tracker, prepared, submit } = invocation;
  if (prepared) {
    const indexId = positive(args.index_id);
    if ((prepared.target.kind === 'indexSubject' ? prepared.target.indexId : prepared.target.id) !== indexId) throw new AppError('STALE_PREVIEW', '目录与冻结计划不一致。');
    const relationId = positive(prepared.relationId); tracker.related(relationId);
    const after = obj(prepared.after);
    await submit(`/p1/indexes/${indexId}/related/${relationId}`, 'PATCH', { comment: after.comment, order: after.order });
    return { id: relationId };
  }
  const indexId = Number(args.index_id);
  await ctx.ownedIndex(indexId, guard.accountId, signal);
  const subjectId = Number(args.subject_id);
  const related = await ctx.related(indexId, subjectId, guard.accountId, signal); const relatedId = positive(related.id);
  tracker.related(relatedId);
  if (typeof related.comment !== 'string' || !Number.isSafeInteger(related.order)) throw new AppError('INVALID_RESPONSE', '目录条目字段不完整，不能安全修改。');
  await submit(`/p1/indexes/${indexId}/related/${relatedId}`, 'PATCH', { comment: args.comment ?? related.comment, order: args.order ?? related.order });
  return { submitted: true, id: relatedId, index_id: indexId, subject_id: subjectId };
};
