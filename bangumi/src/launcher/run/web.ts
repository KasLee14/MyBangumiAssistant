/** Web 入口：多会话登记 + 回环 HTTP/SSE。 */
import type { AgentSessionRuntime } from "@earendil-works/pi-coding-agent";
import { AccountSessionStore } from "../../login/index.js";
import { startWebTerminal } from "../../web/server.js";
import { WebInteractionChannel } from "../../web/session.js";
import { WebSessionManager } from "../../web/session-manager.js";
import type { HostContext, LauncherHost } from "../host.js";
import type { WebOptions } from "../types.js";
import { runtimeFor } from "./runtime.js";

/** web 子命令：多会话登记 + 回环 HTTP/SSE；会话由调用方统一释放。 */
export async function startWeb(
  ctx: HostContext,
  runtime: AgentSessionRuntime,
  web: WebOptions,
  channel: WebInteractionChannel,
): Promise<{
  sessions: WebSessionManager;
  terminal: Awaited<ReturnType<typeof startWebTerminal>>;
}> {
  const sessions = new WebSessionManager({
    initial: { runtime, channel },
    store: new AccountSessionStore(ctx.authDir),
    cwd: ctx.cwd,
    sessionDir: ctx.sessionDir,
    proxy: ctx.proxy,
    timeoutMs: ctx.timeoutMs,
    accountQueue: ctx.accountQueue,
    // 新会话复用首个运行时的 modelRuntime：模型清单与密钥不必重读。
    createRuntime: (manager, sessionChannel) =>
      runtimeFor(ctx, manager, sessionChannel, runtime.services.modelRuntime),
  });
  await sessions.start();
  const terminal = await startWebTerminal({
    sessions,
    port: web.port,
    open: web.open,
  });
  return { sessions, terminal };
}

/** web 入口：多会话登记 + 回环 HTTP/SSE；释放交给 host.close()。 */
export async function runWeb(
  host: LauncherHost,
  runtime: AgentSessionRuntime,
  web: WebOptions,
  channel: WebInteractionChannel,
): Promise<number> {
  const started = await startWeb(host, runtime, web, channel);
  host.useWebSessions(started.sessions);
  await started.terminal.closed;
  return 0;
}
