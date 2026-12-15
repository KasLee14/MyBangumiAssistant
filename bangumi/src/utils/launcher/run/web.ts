/** Web 入口：多会话登记 + 回环 HTTP/SSE。 */
import type { AgentSessionRuntime, SessionManager } from '@earendil-works/pi-coding-agent';

import { startWebTerminal, WebSessionManager } from '../../web/index.js';
import type { HostContext, LauncherHost } from '../host.js';
import { promptCatalogView } from '../prompt-catalog.js';
import { toolCatalogView } from '../tool-catalog.js';
import type { WebOptions } from '../types.js';
import { runtimeFor } from './runtime.js';

/** web 子命令：多会话登记 + 回环 HTTP/SSE；会话由调用方统一释放。 */
export async function startWeb(
  ctx: HostContext,
  runtime: AgentSessionRuntime,
  web: WebOptions
): Promise<{
  sessions: WebSessionManager;
  terminal: Awaited<ReturnType<typeof startWebTerminal>>;
}> {
  const sessions = new WebSessionManager({
    initial: { runtime },
    cwd: ctx.cwd,
    sessionDir: ctx.sessionDir,
    ...(ctx.servicesRef.current === undefined ? {} : { services: ctx.servicesRef.current }),
    // 评估器直调工具用的清单：与模型侧注入的是同一份，避免测试台跑的不是线上工具。
    evalTools: ctx.capability.tools,
    // 新会话复用首个运行时的 modelRuntime：模型清单与密钥不必重读。
    createRuntime: (manager: SessionManager) =>
      runtimeFor(ctx, manager, runtime.services.modelRuntime)
  });
  await sessions.start();
  const terminal = await startWebTerminal({
    sessions,
    tools: toolCatalogView(ctx.catalog, ctx.capability.systemPrompt),
    prompts: promptCatalogView(ctx.capability),
    port: web.port,
    open: web.open
  });
  return { sessions, terminal };
}

/** web 入口：多会话登记 + 回环 HTTP/SSE；释放交给 host.close()。 */
export async function runWeb(
  host: LauncherHost,
  runtime: AgentSessionRuntime,
  web: WebOptions
): Promise<number> {
  const started = await startWeb(host, runtime, web);
  host.useWebSessions(started.sessions);
  await started.terminal.closed;
  return 0;
}
