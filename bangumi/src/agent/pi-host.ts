/**
 * Pi 运行时装配
 *
 * 职责：把「一次运行时」与「每次会话」的装配顺序收敛成两个函数。
 * 边界：只管顺序与所有权；提供方注入、服务、会话、轮次判定与请求绑定
 * 分别落在 runtime/ 下，对话循环、工具协议与历史归 Pi。
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  createAgentSessionRuntime,
  type AgentSessionRuntime,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import { RecoveryController } from "../output/recovery/recovery.js";
import { installRequestBindings } from "./runtime/bindings.js";
import { openModelRuntime } from "./runtime/provider.js";
import { createSession } from "./runtime/session.js";
import { openServices, openSettings } from "./runtime/services.js";
import { installRecovery, installTurnFinalizer } from "./runtime/turn.js";
import type {
  BangumiRuntimeOptions,
  CreateRuntimeResult,
  SessionFactoryInit,
} from "./runtime/types.js";

export type { BangumiRuntimeOptions } from "./runtime/types.js";
export { withProviderFetch } from "./runtime/provider.js";

/** 一次会话装配：模型 → 设置 → 服务 → 会话 → 三个钩子。顺序即依赖方向。 */
async function createSessionRuntime(
  options: BangumiRuntimeOptions,
  agentDir: string,
  init: SessionFactoryInit,
): Promise<CreateRuntimeResult> {
  const modelRuntime = await openModelRuntime(options, agentDir);
  const settings = openSettings(init.cwd, agentDir);
  const recovery = new RecoveryController(() => settings.getRetrySettings());
  const scope = await openServices(options, {
    cwd: init.cwd,
    agentDir,
    modelRuntime,
    settings,
    recovery,
  });
  const session = await createSession(options, scope, init);
  installRecovery(scope, session);
  installTurnFinalizer(scope, session);
  installRequestBindings(scope, session);
  return {
    ...session,
    services: scope.services,
    diagnostics: scope.services.diagnostics,
  };
}

/** 建 agent 运行时；每次建会话重新装配，模型运行时除外 */
export async function createBangumiRuntime(
  options: BangumiRuntimeOptions,
): Promise<AgentSessionRuntime> {
  const agentDir = resolve(options.agentDir);
  const cwd = resolve(options.cwd);
  mkdirSync(agentDir, { recursive: true });
  return createAgentSessionRuntime(
    (init) => createSessionRuntime(options, agentDir, init),
    {
      cwd,
      agentDir,
      sessionManager:
        options.sessionManager ??
        SessionManager.create(cwd, join(agentDir, "sessions")),
    },
  );
}
