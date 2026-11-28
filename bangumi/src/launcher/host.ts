/** 阶段 1：进程级产物一次装齐；此时还没有 Pi 运行时。 */
import type {
  AgentSessionRuntime,
  Args,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import type { createPiTransport } from "../agent/transport.js";
import type { InteractionChannel } from "../interaction/index.js";
import type { WriteJournal } from "../mcp/write/write-journal.js";
import type { WriteRateLimiter } from "../mcp/write/write-rate-limit.js";
import type { ProxyController } from "../support/proxy-controller.js";
import type { TaskQueue } from "../support/task-queue.js";
import type { TraceOptions } from "../tracing/schema.js";
import type { WebInteractionChannel } from "../web/session.js";
import type { WebSessionManager } from "../web/session-manager.js";
import { resolveEntry } from "./entry.js";
import {
  ensureDirs,
  openFacilities,
  openProxy,
  openSession,
  openTransport,
  sessionPaths,
} from "./setup/index.js";
import type { LauncherOptions, WebOptions } from "./types.js";

/** 装配阶段产物：进程级共享，所有入口共用同一份。 */
export interface HostContext {
  /** 启动参数整轮不变，运行时工厂从中取提供方、模型与思考级别。 */
  args: Args;
  /** 入口形态：决定 Pi 用交互界面还是单次输出。 */
  interactive: boolean;
  /** web 子命令的端口与开关；undefined 表示不是 web 入口。 */
  web: WebOptions | undefined;
  cwd: string;
  agentDir: string;
  authDir: string;
  sessionDir: string;
  sessionManager: SessionManager;
  timeoutMs: number;
  /** 当前代理线路，可在 Web 终端里运行中切换 */
  proxy: ProxyController;
  /** 注入 Pi 的 fetch 传输，随代理变化更新 */
  transport: ReturnType<typeof createPiTransport>;
  channel: InteractionChannel;
  /** web 入口的交互通道；终端入口为 undefined */
  webChannel: WebInteractionChannel | undefined;
  /** 登录与账户变更的串行队列 */
  accountQueue: TaskQueue;
  /** 写入额度；启动时从账本重建 */
  writeLimiter: WriteRateLimiter;
  /** 追加式写入事实账本 */
  writeJournal: WriteJournal;
  trace: TraceOptions | undefined;
}

/** 启动句柄：装配产物 + 运行时所有权。释放顺序只由 close() 表达。 */
export interface LauncherHost extends HostContext {
  runtime: AgentSessionRuntime | undefined;
  webSessions: WebSessionManager | undefined;
  /** 登记首个运行时，交给 close() 统一释放。 */
  useRuntime(runtime: AgentSessionRuntime): void;
  /** 交出所有权：print 模式自行释放，close() 不再碰它。 */
  releaseRuntime(): void;
  /** 登记 Web 会话管理器，交给 close() 释放 */
  useWebSessions(sessions: WebSessionManager): void;
  /** 释放运行时与传输；顺序只在这里表达 */
  close(): Promise<void>;
}

/** 阶段 1：进程级产物一次装齐；此时还没有 Pi 运行时。 */
export async function assembleHost(
  options: LauncherOptions,
): Promise<LauncherHost> {
  const args = options.pi;
  const entry = resolveEntry(options, args);
  const proxy = await openProxy(options);
  const dirs = sessionPaths(options, args);
  ensureDirs(dirs);
  const transport = openTransport(proxy);
  const host: LauncherHost = {
    args,
    interactive: entry.interactive,
    web: options.web,
    ...dirs,
    sessionManager: openSession(args, dirs.cwd, dirs.sessionDir),
    timeoutMs: options.timeoutMs,
    proxy,
    transport,
    ...openFacilities(options),
    trace: entry.trace,
    runtime: undefined,
    webSessions: undefined,
    useRuntime(runtime) {
      host.runtime = runtime;
    },
    releaseRuntime() {
      host.runtime = undefined;
    },
    useWebSessions(sessions) {
      host.webSessions = sessions;
    },
    async close() {
      try {
        if (host.webSessions) await host.webSessions.dispose();
        else if (host.runtime) await host.runtime.dispose();
      } finally {
        // 无论上面成败，网络 dispatcher 一定要关。
        await host.transport.close();
      }
    },
  };
  return host;
}
