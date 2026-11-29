/**
 * uncollect_index 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from '../../catalog/schema-kit.js';
import { writeTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, positive, compact } from '../../contract/value.js';
import type { WriteExecute } from '../tool-kit.js';

export const definition = writeTool({
  name: 'uncollect_index',
  description: "取消目录收藏。",
  inputSchema: closed({ index_id: id }, ["index_id"]),
});


export const execute: WriteExecute = async (ctx, args, invocation, signal) => {
  const { guard, prepared, submit } = invocation;
  if (prepared) {
    const indexId = positive(args.index_id);
    if ((prepared.target.kind === 'indexSubject' ? prepared.target.indexId : prepared.target.id) !== indexId) throw new AppError('STALE_PREVIEW', '目录与冻结计划不一致。');
    await submit(`/p1/collections/indexes/${indexId}`, 'DELETE'); return { id: indexId };
  }
  const indexId = Number(args.index_id);
  
  await submit(`/p1/collections/indexes/${indexId}`, 'DELETE'); return { submitted: true, id: indexId };
};
