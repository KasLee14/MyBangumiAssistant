/**
 * MCP 连接门面
 *
 * 职责：管理本地 MCP 客户端的生命周期（首次创建、换线路/登录后重建、关闭），
 * 并给出模型工具实际调用的门面。
 * 边界：只处理「一次调用落到哪个客户端、以及本轮读取作用域」；
 * 业务读写、校验与错误分类都在 mcp/ 内，授权判定在写入边界内。
 */
import { AppError } from '../../support/errors.js';
import type { ProxyController } from '../../support/proxy-controller.js';
import { TOOL_DEFINITIONS } from '../../mcp/catalog/index.js';
import { LocalMcpClient, type McpCallClient } from '../../mcp/tools/bridge/index.js';
import { clearReadRecoveryScope } from '../../mcp/tools/read/index.js';
import type { TraceRecorder } from '../../tracing/recorder.js';
import type { BangumiExtensionConfig } from './config.js';
import type { PresentationState } from './presentation.js';
import type { ReadTurn } from './read-turn.js';

/** 可替换的客户端；嵌入宿主注入的客户端可能没有 close。 */
type Client = McpCallClient & { close?(): Promise<void> };

export interface McpConnection {
  /** 当前客户端；换线路或登录后会替换，调用方每次都要重新取。 */
  client(): Client;
  /** 模型工具看到的面：补本轮读取作用域、取消清理与资源引用登记。 */
  readonly facade: McpCallClient;
  /** 结束当前读取轮次：失效展示缓存、清空读状态并通知 MCP 收尾。 */
  clearReadTurn(): void;
  /** 换线路或登录后重建连接；可注入客户端时不存在。 */
  reconnect?: () => Promise<void>;
  /** 取消代理订阅并关闭客户端；读取轮次的收尾由调用方按顺序表达。 */
  dispose(): Promise<void>;
}

export interface McpConnectionOptions {
  config: BangumiExtensionConfig;
  proxy: ProxyController;
  trace: TraceRecorder;
  readTurn: ReadTurn;
  presentation: PresentationState;
}

export function createMcpConnection(options: McpConnectionOptions): McpConnection {
  const { config, proxy, trace, readTurn, presentation } = options;
  const createClient = (): Client =>
    new LocalMcpClient({
      authDir: config.authDir,
      timeoutMs: config.timeoutMs,
      proxy: proxy.current,
      onTrace: (event) => trace.mcpDiagnostic(event),
    });
  let current: Client = config.client ?? createClient();

  /** 只对真实本地客户端记录 MCP 诊断；注入的测试客户端不算。 */
  const isLocalClient = (): boolean =>
    config.client === undefined && current instanceof LocalMcpClient;

  /** 一轮读上下文收尾：先失效展示缓存，再清空本轮读状态并通知 MCP。 */
  const clearReadTurn = (): void => {
    presentation.store.invalidate();
    const ending = readTurn.end();
    if (!ending) return;
    clearReadRecoveryScope(ending);
    try {
      void current.endReadContext?.(ending).catch(() => {
        /* 清理失败不改变已执行业务。 */
      });
    } catch {
      /* 嵌入客户端同步清理失败亦不改变业务。 */
    }
  };

  const facade: McpCallClient = {
    ...(current.readCachedResource
      ? {
          readCachedResource: (ref: string, signal?: AbortSignal) => {
            const turnId = readTurn.id();
            if (!turnId || !current.readCachedResource)
              throw new AppError(
                'RESOURCE_REF_EXPIRED',
                '没有可用的当前读取轮次。',
              );
            return current.readCachedResource(ref, signal, { turnId });
          },
        }
      : {}),
    call: (name, args, signal, guard, batch, read) => {
      // 写工具先失效本轮只读缓存：写入之后旧事实不能继续用于展示。
      if (
        TOOL_DEFINITIONS.find((tool) => tool.name === name)?.effect === 'write'
      ) {
        readTurn.queries.clear();
        readTurn.refs.clear();
        presentation.store.invalidate();
        presentation.store.begin();
      }
      const turnId = readTurn.id();
      const scope =
        TOOL_DEFINITIONS.find((tool) => tool.name === name)?.effect === 'read'
          ? read ?? (turnId ? { turnId } : undefined)
          : undefined;
      const cancelled = () => {
        if (readTurn.id() === turnId) clearReadTurn();
      };
      signal?.addEventListener('abort', cancelled, { once: true });
      return trace
        .mcp(
          name,
          args,
          () => current.call(name, args, signal, guard, batch, scope),
          guard?.accountId,
          isLocalClient(),
        )
        .then((value) => {
          // 只有同一轮次仍未结束时才接受新引用，取消后到达的结果不得污染下一轮。
          if (
            turnId === readTurn.id() &&
            value &&
            typeof value === 'object' &&
            'resourceRef' in value &&
            typeof value.resourceRef === 'string'
          )
            readTurn.refs.add(value.resourceRef);
          return value;
        })
        .finally(() => signal?.removeEventListener('abort', cancelled));
    },
    close: async () => {
      await current.close?.();
    },
  };

  const reconnect = config.client
    ? undefined
    : async (): Promise<void> => {
        presentation.store.invalidate();
        readTurn.refs.clear();
        readTurn.queries.clear();
        const previous = current;
        current = createClient();
        try {
          await previous.close?.();
        } catch {
          /* 旧子进程可能已退出。 */
        }
      };

  const unsubscribe = config.client
    ? undefined
    : proxy.onChange(async () => {
        await reconnect?.();
      });

  return {
    client: () => current,
    facade,
    clearReadTurn,
    ...(reconnect ? { reconnect } : {}),
    async dispose() {
      unsubscribe?.();
      await current.close?.();
    },
  };
}
