/**
 * 轮次终结判定
 *
 * 职责：决定一个助手轮次能否作为完整交付收尾：整批工具全部成功、属于本轮、
 * 没有未结案写入，并且不是取消或排队状态。
 * 边界：只看事实（工具结果、停因、取消信号），不解析模型自述；
 * 正文发布在 output/presentation，恢复预算在 output/recovery。
 */
import { installSessionOverrides } from '../../pi/index.js';
import { extensionReplyAssembler } from '../extension/index.js';
import type { SessionScope } from './services.js';
import type {
  CreatedSession,
  FinishOutcome,
  ReplyAssembler,
  Turn,
} from './types.js';

/** 扩展句柄是延迟出现的，取装配器只走这一个入口。 */
function assemblerOf(scope: SessionScope): ReplyAssembler | undefined {
  const extension = scope.extension();
  return extension ? extensionReplyAssembler(extension) : undefined;
}

/** 把恢复控制器绑到会话，并与展示预算共享上限 */
export function installRecovery(
  scope: SessionScope,
  session: CreatedSession,
): void {
  scope.recovery.bind(session.session);
  // 展示装配与恢复预算共享同一个上限，耗尽后才能判定「未完整生成」。
  assemblerOf(scope)?.setRecoveryBudget(
    () => scope.recovery.remainingRecoveryAttempts,
  );
}

/** 本次轮次是否属于当前展示装配：防止拿上一轮的凭证替这一轮收尾。 */
function turnOwnedBy(turn: Turn, assembler: ReplyAssembler): boolean {
  return (
    turn.message.diagnostics?.findLast(
      (item) => item.type === "bangumi_presentation_source",
    )?.details?.turnId === assembler.snapshot()?.turnId
  );
}

/** 不能当作完整交付的写入终态 */
const UNSETTLED_WRITE_STATES = [
  "unknown",
  "partial",
  "cancelled",
  "failed",
] as const;

/** execute_write_batch 结果中与本轮判定相关的字段 */
interface WriteBatchDetails {
  value?: {
    state?: string;
    summary?: { unknown?: number; failed?: number; blocked?: number };
  };
}

/** 业务写入结果未知或部分成功时，不能把这一轮当成完整交付。 */
function hasUnsettledWrite(turn: Turn): boolean {
  return turn.toolResults.some((result) => {
    if (result.toolName !== "execute_write_batch") return false;
    const value = (result.details as WriteBatchDetails | undefined)?.value;
    return (
      UNSETTLED_WRITE_STATES.some((state) => state === (value?.state ?? "")) ||
      Number(value?.summary?.unknown ?? 0) > 0
    );
  });
}

/** 判定一轮是否完整交付所需的全部事实 */
interface TurnCompletionInput {
  turn: Turn;
  operation: string;
  sameOwner: boolean;
  previous: FinishOutcome | undefined;
  aborted: boolean;
  queued: boolean;
}

/** 整批工具调用全部成功、属于本轮、且没有未结案写入时才算完成。 */
function isCompleteTurn(input: TurnCompletionInput): boolean {
  const { turn, operation, sameOwner, previous, aborted, queued } = input;
  const calls = turn.message.content.filter((part) => part.type === "toolCall");
  return (
    sameOwner &&
    turn.message.stopReason === "toolUse" &&
    calls.at(-1)?.id === operation &&
    calls.length === turn.toolResults.length &&
    calls.every((call, index) => {
      const result = turn.toolResults[index];
      return (
        result?.toolCallId === call.id &&
        result?.toolName === call.name &&
        !result?.isError
      );
    }) &&
    !hasUnsettledWrite(turn) &&
    !aborted &&
    !queued &&
    previous?.action !== "continue"
  );
}

/** 提交成功另存内部凭证：含回答/轮次/操作与全成功事实，不进模型或正文。 */
function commitPresentation(
  scope: SessionScope,
  assembler: ReplyAssembler,
  operation: string,
  turn: Turn,
): void {
  assembler.finish("completed");
  const snapshot = assembler.snapshot()!;
  scope.extension()?.appendEntry("bangumi/presentation_commit", {
    version: 1,
    replyId: snapshot.replyId,
    turnId: snapshot.turnId,
    operationId: operation,
    batch: turn.message.content
      .filter((part) => part.type === "toolCall")
      .map((call) => ({ id: call.id, name: call.name })),
    evidence: "all_tools_succeeded",
  });
}

/**
 * 轮次终结：取消、恢复耗尽、整批完成三种结局。
 *
 * 前两种**不依赖** completionOperation——取消可以晚于成功工具结果，
 * 那时可能已经没有待提交的操作；先判它们，再取操作。
 */
export function installTurnFinalizer(
  scope: SessionScope,
  session: CreatedSession,
): void {
  installSessionOverrides(session.session, {
    finishTurn: (original) => async (turn, signal) => {
      const previous = await original?.(turn, signal);
      const assembler = assemblerOf(scope);
      if (!assembler) return previous || undefined;
      const sameOwner = turnOwnedBy(turn, assembler);
      const aborted = signal?.aborted === true;
      // 取消可以晚于成功工具结果；不能靠下一模型错误消息才修正正文终态。
      if (aborted && sameOwner) {
        assembler.discardCompletion();
        assembler.finish("aborted");
        return { action: "end" };
      }
      if (assembler.recoveryExhausted) {
        assembler.discardCompletion();
        return { action: "end" };
      }
      const operation = assembler.completionOperation();
      if (operation === undefined) return previous || undefined;
      // 只要拿到操作就无条件丢弃未完成的完成前缀，与是否完成无关。
      assembler.discardCompletion();
      if (
        isCompleteTurn({
          turn,
          operation,
          sameOwner,
          previous,
          aborted,
          queued: session.session.agent.hasQueuedMessages(),
        })
      ) {
        commitPresentation(scope, assembler, operation, turn);
        return { action: "end" };
      }
      return previous || undefined;
    },
  });
}
