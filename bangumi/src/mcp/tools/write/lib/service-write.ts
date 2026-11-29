import { AppError, SubmissionError, safeError } from '../../../../support/errors.js';
import { isDeepStrictEqual } from 'node:util';
import { isWatchedUntil, watchedUntilIds } from '../../../contract/read/episode-progress.js';
import { obj, positive, compact, type ObjectValue } from '../../../contract/value.js';
import type { McpWriteGuard } from '../../../contract/write-guard.js';
import type { McpTransport } from '../../../upstream/transport.js';
import { canonicalRelated } from '../../subject/lib/canonical.js';
import { SubmissionTracker } from '../../../contract/write/submission.js';
import { WRITE_EXECUTORS } from '../../index.js';
import type { ToolContext } from '../../tool-kit.js';

/**
 * 逐项写入投递
 *
 * 职责：把一次已授权计划的 14 个固定写操作映射成 HTTP 提交，并记录每个网络阶段的投递事实。
 * 边界：只负责提交与回执；授权、冻结、回读核实与恢复判定都在 write-boundary 与 write-verification，本文件不判断要不要写。
 */

export interface WriteSubmissionDeps {
  readonly transport: McpTransport;
  assertAccount(accountId: number, signal?: AbortSignal): Promise<void>;
  allAccount(path: string, accountId: number, query?: ObjectValue, signal?: AbortSignal): Promise<unknown[]>;
  myCollection(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue | null>;
  privateEpisode(episodeId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  allPrivateEpisodes(subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue[]>;
  ownedIndex(indexId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  related(indexId: number, subjectId: number, accountId: number, signal?: AbortSignal): Promise<ObjectValue>;
  toolContext(): ToolContext;
}
export interface WriteSubmission {
  write(name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown>;
}
export function createWriteSubmission(deps: WriteSubmissionDeps): WriteSubmission {
  return { write: (name, args, guard, signal) => write(deps, name, args, guard, signal) };

async function write(deps: WriteSubmissionDeps, name: string, args: ObjectValue, guard: McpWriteGuard, signal?: AbortSignal): Promise<unknown> {
  const tracker = new SubmissionTracker(name, args, guard.accountId, guard.subjectId);
  try {
    const execute = WRITE_EXECUTORS[name];
    if (!execute) throw new AppError('UNKNOWN_TOOL', '未登记的写入映射。');
    const prepared = guard.batchPreparation;
    const submit = prepared
      ? (path: string, method: string, body?: unknown) => tracker.submit(path, method, () => deps.transport.account(path,
        { method, ...(body === undefined ? {} : { body }), expectedAccountId: guard.accountId }, signal))
      : async (path: string, method: string, body?: unknown) => {
        if (guard.prepared === undefined) await deps.assertAccount(guard.accountId, signal);
        signal?.throwIfAborted();
        return tracker.submit(path, method, () => deps.transport.account(path,
          body === undefined ? { method, expectedAccountId: guard.accountId } : { method, body, expectedAccountId: guard.accountId }, signal));
      };
    return tracker.finish(await execute(deps.toolContext(), args, { guard, tracker, prepared, submit }, signal));
  }
  catch (error) { const failure = safeError(error); throw new SubmissionError(failure.code, failure.message, tracker.failed()); }
}

}
