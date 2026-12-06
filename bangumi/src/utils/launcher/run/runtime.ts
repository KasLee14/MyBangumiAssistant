/** 会话运行时工厂：首个会话与 Web 新建会话共用。 */
import type {
  AgentSessionRuntime,
  ModelRuntime,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import {
  createBangumiExtension,
  createBangumiRuntime,
} from "../../agent/index.js";
import { readProfile } from "../../web/profile.js";
import type { HostContext, LauncherHost } from "../host.js";
import { proxyManager } from "../setup/index.js";

/**
 * 一套「会话 → 运行时」装配。
 *
 * 首个会话与 web 新建会话只差 sessionManager；`modelRuntime` 由首个运行时提供、
 * 后续会话复用，避免重复读取 models.json。扩展与 Pi 传输共用同一个自动代理实例。
 */
export function runtimeFor(
  ctx: HostContext,
  sessionManager: SessionManager,
  modelRuntime?: ModelRuntime,
): Promise<AgentSessionRuntime> {
  return createBangumiRuntime({
    cwd: ctx.cwd,
    agentDir: ctx.agentDir,
    sessionManager,
    fetch: ctx.transport.fetch,
    systemPrompt: ctx.capability.systemPrompt,
    ...(modelRuntime === undefined ? {} : { modelRuntime }),
    extension: createBangumiExtension({
      timeoutMs: ctx.timeoutMs,
      agentDir: ctx.agentDir,
      proxyManager: proxyManager(),
      tools: ctx.capability.tools,
      toolPrompts: ctx.capability.toolPrompts,
      promptNotes: ctx.capability.promptNotes,
      profile: () => readProfile(ctx.agentDir),
    }),
    ...(ctx.args.provider === undefined ? {} : { provider: ctx.args.provider }),
    ...(ctx.args.model === undefined ? {} : { model: ctx.args.model }),
    ...(ctx.args.thinking === undefined
      ? {}
      : { thinkingLevel: ctx.args.thinking }),
  });
}

/** 建运行时并登记所有权；--name 写进会话头部。 */
export async function startRuntime(
  host: LauncherHost,
): Promise<AgentSessionRuntime> {
  const runtime = await runtimeFor(host, host.sessionManager);
  host.useRuntime(runtime);
  if (host.args.name)
    runtime.session.sessionManager.appendSessionInfo(host.args.name);
  return runtime;
}

/** `--list-models` 打完清单就结束，不进入任何入口。 */
export function printModels(
  runtime: AgentSessionRuntime,
  pattern: string | true,
): void {
  const filter = typeof pattern === "string" ? pattern.toLowerCase() : "";
  for (const model of runtime.services.modelRuntime.getModels()) {
    const name = `${model.provider}/${model.id}`;
    if (!filter || name.toLowerCase().includes(filter))
      process.stdout.write(`${name}\n`);
  }
}
