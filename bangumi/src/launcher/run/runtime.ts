/** 会话运行时工厂：首个会话与 Web 新建会话共用。 */
import type {
  AgentSessionRuntime,
  ModelRuntime,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import { createBangumiExtension } from "../../agent/extension.js";
import { createBangumiRuntime } from "../../agent/pi-host.js";
import type { InteractionChannel } from "../../interaction/index.js";
import type { HostContext, LauncherHost } from "../host.js";

/**
 * 一套「会话 → 运行时」装配。
 *
 * 首个会话与 web 新建会话只差 sessionManager 与交互通道；`modelRuntime` 由首个运行时
 * 提供、后续会话复用，避免重复读取 auth.json 与 models.json。
 */
export function runtimeFor(
  ctx: HostContext,
  sessionManager: SessionManager,
  channel: InteractionChannel,
  modelRuntime?: ModelRuntime,
): Promise<AgentSessionRuntime> {
  return createBangumiRuntime({
    cwd: ctx.cwd,
    agentDir: ctx.agentDir,
    sessionManager,
    fetch: ctx.transport.fetch,
    ...(modelRuntime === undefined ? {} : { modelRuntime }),
    extension: createBangumiExtension({
      authDir: ctx.authDir,
      timeoutMs: ctx.timeoutMs,
      proxy: ctx.proxy,
      channel,
      accountQueue: ctx.accountQueue,
      writeLimiter: ctx.writeLimiter,
      writeJournal: ctx.writeJournal,
      ...(ctx.trace === undefined ? {} : { trace: ctx.trace }),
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
  const runtime = await runtimeFor(host, host.sessionManager, host.channel);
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
