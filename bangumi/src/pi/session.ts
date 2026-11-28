import type { AgentSession } from '@earendil-works/pi-coding-agent';

/**
 * 宿主对 Pi 会话对象的替换点。
 *
 * Pi 把 `Agent` 的 `streamFunction` / `finishTurn` / `toolExecution` 暴露成可写字段，
 * 宿主据此接管流装配、轮次终结与工具串行。这类改写分散在业务代码里时，
 * 「我们到底改了 Pi 的哪些行为」无法一眼回答，升级 Pi 也无从判断影响面。
 * 所以：**赋值动作只在这里发生，业务判定留在调用方**。
 *
 * 刻意不做的事：不把 `isCompleteTurn`、`commitPresentation` 这类轮次判定搬进来。
 * 它们是业务规则，搬进适配层会让这里长成第二个 pi-host。
 *
 * **边界例外（已决策，不是遗漏）**：`output/recovery.ts` 的 `bind(session)` 仍直接
 * 改写 `beforeToolCall` / `prepareRequest` / `abort` / `abortRetry` / `finishTurn` /
 * `streamFunction` 六处。那六处与恢复状态机深度耦合，且 `streamFunction` 的包装体有
 * 80 行；恢复链路没有自动化回归，重排无法验证等价性，所以不纳入本入口。
 */

/** Pi 的流函数签名。用类型提取而非手写，避免与上游签名漂移。 */
export type SessionStreamFunction = AgentSession['agent']['streamFunction'];
/** Pi 的轮次终结回调。上游允许不装，所以原实现可能是 undefined。 */
export type SessionFinishTurn = NonNullable<AgentSession['agent']['finishTurn']>;

export interface SessionOverrides {
  /**
   * 工具执行策略。只有 true 才设置——Pi 默认 parallel，
   * 而宿主需要 sequential 才能在写入批次内保证步骤顺序。
   */
  readonly sequentialTools?: boolean;
  /**
   * 初始 active 工具集。这是 Pi 的公开方法，本不算「替换」，
   * 但会话刚建时扩展句柄可能还没出现，拿不到 `pi.setActiveTools`，只能从会话侧设。
   */
  readonly initialActiveTools?: readonly string[];
  /** 包装流函数：收到 Pi 原实现，返回替换实现。 */
  readonly streamFunction?: (original: SessionStreamFunction) => SessionStreamFunction;
  /** 包装轮次终结：收到 Pi 原实现（可能为空），返回替换实现。 */
  readonly finishTurn?: (original: SessionFinishTurn | undefined) => SessionFinishTurn;
}

/** 按字段登记宿主替换；未给出的字段保持 Pi 原行为。 */
export function installSessionOverrides(session: AgentSession, overrides: SessionOverrides): void {
  if (overrides.sequentialTools) session.agent.toolExecution = 'sequential';
  if (overrides.initialActiveTools) session.setActiveToolsByName([...overrides.initialActiveTools]);
  if (overrides.streamFunction) session.agent.streamFunction = overrides.streamFunction(session.agent.streamFunction);
  if (overrides.finishTurn) session.agent.finishTurn = overrides.finishTurn(session.agent.finishTurn);
}
