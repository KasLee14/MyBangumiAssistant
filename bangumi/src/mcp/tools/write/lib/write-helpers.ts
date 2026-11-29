/**
 * 写入工具共享校验
 *
 * 职责：单章节写入的宿主授权与现状核对；授权、冻结、回读仍在 write-boundary 与 write-verification。
 * 边界：只做校验，不提交、不记录投递事实。
 */

import { AppError } from '../../../../support/errors.js';
import { obj, type ObjectValue } from '../../../contract/value.js';
import type { McpWriteGuard } from '../../../contract/write-guard.js';

/** 章节所属作品与现状必须与宿主授权一致。 */
export function checkEpisode(episode: ObjectValue, guard: McpWriteGuard, subjectId?: number): void {
  const target = subjectId ?? guard.subjectId;
  if (!target || episode.subject_id !== target || guard.subjectId !== undefined && guard.subjectId !== target) throw new AppError('STALE_PREVIEW', '章节所属作品与宿主授权不一致。');
  if (guard.expectedStatus !== undefined && obj(episode.collection).type !== guard.expectedStatus) throw new AppError('STALE_PREVIEW', '章节现状已变化，需重新预览。');
}
