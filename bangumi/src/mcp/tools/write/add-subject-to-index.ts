/**
 * add_subject_to_index 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, int, text } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact } from '../../contract/value.js';
import { canonicalRelated } from '../subject/lib/canonical.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'add_subject_to_index',
  description: "向本账户目录加入作品。",
  inputSchema: closed({
      index_id: id,
      subject_id: id,
      comment: text(2000),
      order: int(0, 1000000),
    }, ["index_id", "subject_id"]),
});


export const execute: WriteExecute = async (ctx, args, invocation, signal) => {
  const { guard, prepared, submit } = invocation;
  if (prepared) {
    const indexId = positive(args.index_id);
    if ((prepared.target.kind === 'indexSubject' ? prepared.target.indexId : prepared.target.id) !== indexId) throw new AppError('STALE_PREVIEW', '目录与冻结计划不一致。');
    const sid = positive(args.subject_id);
    if (prepared.target.subjectId !== sid) throw new AppError('STALE_PREVIEW', '目录作品与冻结计划不一致。');
    const value = obj(await submit(`/p1/indexes/${indexId}/related`, 'PUT', { cat: 0, sid, comment: args.comment, order: args.order }));
    return { id: positive(value.id) };
  }
  const indexId = Number(args.index_id);
  await ctx.ownedIndex(indexId, guard.accountId, signal);
  const subjectId = Number(args.subject_id);
  const related = await ctx.allAccount(`/p1/indexes/${indexId}/related`, guard.accountId, { cat: 0 }, signal);
  if (related.map(canonicalRelated).some(item => item.subject_id === subjectId)) throw new AppError('STALE_PREVIEW', '作品已在目录中，不重复加入。');
  const result = obj(await submit(`/p1/indexes/${indexId}/related`, 'PUT', compact({ cat: 0, sid: subjectId, comment: args.comment, order: args.order })));
  return { submitted: true, id: positive(result.id), index_id: indexId, subject_id: subjectId };
};
