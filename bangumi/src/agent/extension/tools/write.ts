/**
 * 写入工具装配
 *
 * 职责：注册唯一的账户写入工具 `execute_write_batch`，并在 Web 宿主下套上账户队列。
 * 边界：计划、授权、执行与回读都在 mcp/write/；这里只负责
 * 「记录写入事实」与「多会话排队时不把旧计划提交出去」。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { AppError } from '../../../support/errors.js';
import { createBatchWriteTool } from '../../../mcp/tools/write/lib/batch-write.js';
import type { AgentScope } from '../scope.js';

export function buildWriteTools(scope: AgentScope): ToolDefinition[] {
  const batch = createBatchWriteTool(
    scope.boundary,
    (record) => {
      scope.config.writeJournal?.append({ kind: 'bangumi-batch', ...record });
      scope.pi.appendEntry('bangumi/batch', record);
      scope.trace.record('batch.fact', record);
    },
    scope.trace,
  );
  const queue = scope.config.accountQueue;
  if (!queue) return [batch];
  return [
    {
      ...batch,
      // 排队期间用户可能已经发下一条输入：提交前比对输入快照，旧计划不能越队执行。
      execute: (toolCallId, args, signal, onUpdate, ctx) => {
        const expected = scope.input();
        const queued = performance.now();
        let acquired = false;
        return queue
          .run(() => {
            acquired = true;
            scope.trace.record('account_queue.wait', {
              duration_ms: performance.now() - queued,
              outcome: 'acquired',
            });
            if (scope.input() !== expected)
              throw new AppError(
                'STALE_PREVIEW',
                '排队期间用户输入已改变，未提交旧计划。',
              );
            return batch.execute(toolCallId, args, signal, onUpdate, ctx);
          }, signal)
          .catch((error: unknown) => {
            if (!acquired)
              scope.trace.record('account_queue.wait', {
                duration_ms: performance.now() - queued,
                outcome: 'cancelled',
              });
            throw error;
          });
      },
    },
  ];
}
