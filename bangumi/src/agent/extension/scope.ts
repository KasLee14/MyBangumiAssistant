/**
 * 扩展装配作用域
 *
 * 职责：一次扩展装配内唯一的状态持有者：把配置归一化，创建读轮、展示、
 * MCP 连接与写入边界，并向工具、事件、命令三个方向提供同一份能力视图。
 * 边界：不注册任何工具、事件或命令；不写业务判定。注册顺序由 extension.ts 表达。
 */
import { randomUUID } from 'node:crypto';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { Api, Model } from '@earendil-works/pi-ai';
import { credentialValues, redact, AppError } from '../../support/errors.js';
import { policyFor } from '../../support/proxy.js';
import { ProxyController } from '../../support/proxy-controller.js';
import { AccountSessionStore } from '../../login/index.js';
import {
  createTerminalChannel,
  type InteractionChannel,
} from '../../interaction/index.js';
import {
  createWriteBoundary,
  type WriteBoundary,
  type WriteInput,
} from '../../mcp/tools/write/lib/write-boundary.js';
import { PRESENTATION_TOOL_NAMES } from '../../output/presentation/presentation-contract.js';
import { resetBangumiToolLoadout } from '../../mcp/catalog/index.js';
import type { ResourceContentResolver } from '../../output/content/resource-content.js';
import { TraceRecorder } from '../../tracing/recorder.js';
import type { BangumiExtensionConfig } from './config.js';
import {
  bindExtensionCapabilities,
  type ExtensionCapabilities,
} from './accessors.js';
import { createMcpConnection, type McpConnection } from './connection.js';
import { createPresentationState, type PresentationState } from './presentation.js';
import { createReadTurn, type ReadTurn } from './read-turn.js';

/** 扩展装配的默认输入：空文本、第 0 代、独立请求 ID。 */
function emptyInput(): WriteInput {
  return { text: '', generation: 0, requestId: randomUUID() };
}

export interface AgentScope {
  readonly pi: ExtensionAPI;
  readonly config: BangumiExtensionConfig;
  readonly trace: TraceRecorder;
  readonly channel: InteractionChannel;
  readonly proxy: ProxyController;
  readonly store: AccountSessionStore;
  readonly readTurn: ReadTurn;
  readonly presentation: PresentationState;
  readonly connection: McpConnection;
  readonly boundary: WriteBoundary;
  /** 本次请求实际使用的模型；展示工具按它决定输出形式。 */
  model(): Model<Api> | undefined;
  observeModel(model: Model<Api> | undefined): void;
  /** 写入边界判定「同一轮」用的输入快照。 */
  input(): WriteInput;
  beginInput(input: WriteInput): void;
  /** 真实用户轮开始：清空组件目录、退役展示工具、重置发现装载。 */
  retireTurnTools(): void;
  /** 结束当前读取轮次：失效展示缓存、清空读状态、通知 MCP 收尾。 */
  clearReadTurn(): void;
  /** 登录或登出后重建 MCP 连接；可注入客户端时不存在。 */
  reconnect?: () => Promise<void>;
  /** 会话关闭：结束读取轮次并关闭连接。 */
  dispose(): Promise<void>;
}

export function createAgentScope(
  pi: ExtensionAPI,
  config: BangumiExtensionConfig,
): AgentScope {
  const trace = new TraceRecorder(config.trace);
  const proxy =
    config.proxy instanceof ProxyController
      ? config.proxy
      : new ProxyController(policyFor(config.proxy));
  const channel = config.channel ?? createTerminalChannel();
  const store = config.store ?? new AccountSessionStore(config.authDir);
  const readTurn = createReadTurn();

  let currentModel: Model<Api> | undefined;
  let input = emptyInput();

  /** 缓存资源解析器只认本轮已登记的引用；轮次结束后一律视为过期。 */
  const resolver: ResourceContentResolver = async (ref, signal, selection) => {
    const turnId = readTurn.id();
    if (!turnId || !readTurn.refs.has(ref))
      throw new AppError('RESOURCE_SCOPE_MISMATCH', '资源引用不属于当前读取轮次。');
    const client = connection.client();
    if (!client.readCachedResource)
      throw new AppError('MCP_PROTOCOL_ERROR', '当前 MCP 客户端没有缓存读取接口。');
    return client.readCachedResource(ref, signal, { turnId }, selection);
  };
  const presentation = createPresentationState({ pi, trace, resolver });
  bindExtensionCapabilities(pi, {
    resolver,
    catalog: presentation.catalog,
    assembler: presentation.assembler,
    setModel: (model) => {
      currentModel = model;
    },
  });

  const connection = createMcpConnection({
    config,
    proxy,
    trace,
    readTurn,
    presentation,
  });

  resolver.isCurrent = (ref) =>
    readTurn.refs.has(ref) || presentation.store.isCurrent(ref);
  presentation.catalog.setReferenceValidator((ref) => readTurn.refs.has(ref));

  const boundary = createWriteBoundary(
    connection.facade,
    () => input,
    (record) => {
      pi.appendEntry('bangumi/write', record);
      trace.record('write.fact', record);
    },
    channel,
    trace,
    {
      ...(config.writeLimiter ? { limiter: config.writeLimiter } : {}),
      ...(config.writeJournal ? { journal: config.writeJournal } : {}),
      ...(connection.reconnect ? { resetClient: connection.reconnect } : {}),
    },
  );

  return {
    pi,
    config,
    trace,
    channel,
    proxy,
    store,
    readTurn,
    presentation,
    connection,
    boundary,
    model: () => currentModel,
    observeModel(model) {
      currentModel = model;
    },
    input: () => input,
    beginInput(next) {
      input = next;
    },
    retireTurnTools() {
      presentation.catalog.reset();
      pi.setActiveTools(
        pi
          .getActiveTools()
          .filter(
            (name) =>
              !(PRESENTATION_TOOL_NAMES as readonly string[]).includes(name),
          ),
      );
      resetBangumiToolLoadout(pi, ['get_subject_details']);
    },
    clearReadTurn: () => connection.clearReadTurn(),
    ...(connection.reconnect ? { reconnect: connection.reconnect } : {}),
    dispose: () => connection.dispose(),
  };
}

/** 真实用户输入的快照：脱敏后的原文、递增代次与独立请求 ID。 */
export function nextInput(previous: WriteInput, text: string): WriteInput {
  return {
    text: redact(text, credentialValues()),
    generation: previous.generation + 1,
    requestId: randomUUID(),
  };
}
