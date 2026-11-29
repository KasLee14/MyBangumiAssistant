/** 阶段 1：进程级产物一次装齐；此时还没有 Pi 运行时。 */
import type {
  AgentSessionRuntime,
  Args,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import type { createPiTransport } from "../agent/index.js";
import type { InteractionChannel } from "../interaction/index.js";
import type { WriteJournal } from "../mcp/tools/write/lib/write-journal.js";
import type { WriteRateLimiter } from "../mcp/tools/write/lib/write-rate-limit.js";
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
  /** 参数取用：Pi 参数是整轮唯一的启动参数来源，之后谁都不再回头读 argv。 */
  const args = options.pi;
  /** 入口判定：算出是否交互、trace 该记哪个入口，顺带做非交互时的 TTY 校验。 */
  const entry = resolveEntry(options, args);
  /** 代理定线：启动时发现一次线路，之后 Web 端可在运行中切换（只影响本次运行）。 */
  const proxy = await openProxy(options);
  /** 路径推导：纯计算 cwd / agentDir / authDir / sessionDir，不产生任何目录副作用。 */
  const dirs = sessionPaths(options, args);
  /** 目录创建：agent 与 auth 必须在任何 Pi 调用之前就位，否则 Pi 缓存与会话无处落盘。 */
  ensureDirs(dirs);
  /** 传输装配：造注入 Pi 的 fetch 并订阅代理变化，换线路只更新 dispatcher，不必重建运行时。 */
  const transport = openTransport(proxy);
  /** 句柄成型：把下面各项装进一个对象，close() 是它唯一的释放出口。 */
  const host: LauncherHost = {
    /** 原样带入：运行时工厂要从这里取提供方、模型与思考级别。 */
    args,
    /** 入口形态：决定 Pi 用交互界面还是单次输出。 */
    interactive: entry.interactive,
    /** 网页配置：端口与是否自动开浏览器；undefined 表示不是 web 入口。 */
    web: options.web,
    /** 目录展开：一次带入 cwd / agentDir / authDir / sessionDir 四项。 */
    ...dirs,
    /** 会话打开：四种方式（指定 / 内存 / 最近 / 新建）由 Pi 决定，这里是唯一选择点。 */
    sessionManager: openSession(args, dirs.cwd, dirs.sessionDir),
    /** 超时设置：Bangumi 请求的毫秒上限，向下游 MCP 工具层透传。 */
    timeoutMs: options.timeoutMs,
    /** 代理控制器：Web 设置弹窗运行中切换线路时读写它。 */
    proxy,
    /** 网络传输：close() 里必须最后一个关掉的东西。 */
    transport,
    /** 设施展开：交互通道、账户队列、写入额度与事实账本一次装齐。 */
    ...openFacilities(options),
    /** 轨迹选项：undefined 表示本次运行不记录轨迹。 */
    trace: entry.trace,
    /** 运行时槽位：先留空，等 runEntry 建好首个运行时再由 useRuntime 登记。 */
    runtime: undefined,
    /** 会话槽位：先留空，等 runWeb 建好多会话管理器再由 useWebSessions 登记。 */
    webSessions: undefined,
    /** 登记运行时：交出所有权，此后 close() 负责释放它。 */
    useRuntime(runtime) {
      /** 只存引用：何时释放由 close() 统一表达，这里不碰顺序。 */
      host.runtime = runtime;
    },
    /** 交出所有权：print 模式会自行释放运行时，close() 之后不再碰它。 */
    releaseRuntime() {
      /** 清空槽位：这是「不要帮我释放」的唯一表达方式。 */
      host.runtime = undefined;
    },
    /** 登记会话管理器：Web 多会话的释放也交给 close()。 */
    useWebSessions(sessions) {
      /** 只存引用：同样不在这里表达释放顺序。 */
      host.webSessions = sessions;
    },
    /** 统一释放：先会话或运行时，最后一定关网络 dispatcher。 */
    async close() {
      /** 保护块：dispose 抛错也要把传输关掉。 */
      try {
        /** 网页优先：多会话管理器存在时，运行时的释放已包含在它内部，不能再释放一次。 */
        if (host.webSessions) await host.webSessions.dispose();
        /** 否则释放首个运行时；被 releaseRuntime 交出的槽位是空的，自然跳过。 */
        else if (host.runtime) await host.runtime.dispose();
      /** 兜底收尾：无论上面成败，都走到这里。 */
      } finally {
        /** 最后关网：dispatcher 关掉后不再有出站请求，所以它必须排在最后。 */
        await host.transport.close();
      }
    },
  };
  /** 返回句柄：之后的 runEntry 与 finally 都只通过它访问资源。 */
  return host;
}
