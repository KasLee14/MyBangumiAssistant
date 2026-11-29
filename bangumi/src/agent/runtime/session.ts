/**
 * 会话创建
 *
 * 职责：解析模型与思考级别，建 Pi 会话，收敛本轮可见的工具集合，并安装宿主对
 * Pi 会话行为的改写（串行工具执行、初始可见集）。
 * 边界：工具「能不能用」由工具注册表决定（能力白名单 = 全部已注册工具），
 * 初始可见集合与白名单同源；这里只决定「可见哪些」与串行执行开关。
 */
import {
  type AgentSession,
  createAgentSessionFromServices,
  resolveCliModel,
} from '@earendil-works/pi-coding-agent';
import type {
  BangumiRuntimeOptions,
  CreatedSession,
  SessionFactoryInit,
  SessionServices,
} from './types.js';
import type { SessionScope } from './services.js';

/** 解析 CLI 指定的模型与思考级别，非法组合即抛错 */
function resolveModel(
  options: BangumiRuntimeOptions,
  modelRuntime: SessionScope['modelRuntime'],
): ReturnType<typeof resolveCliModel> {
  const resolved = resolveCliModel({
    ...(options.provider === undefined
      ? {}
      : { cliProvider: options.provider }),
    ...(options.model === undefined ? {} : { cliModel: options.model }),
    ...(options.thinkingLevel === undefined
      ? {}
      : { cliThinking: options.thinkingLevel }),
    modelRuntime,
  });
  if (resolved.error) throw new Error(resolved.error);
  return resolved;
}

/** 全部扩展注册的工具，顺序即声明顺序 */
export function registeredTools(services: SessionServices) {
  return services.resourceLoader
    .getExtensions()
    .extensions.flatMap((ext) => [...ext.tools.values()]);
}

/** 初始可见集合 = 全部已注册工具（与能力白名单同一份清单）。 */
function initialToolNames(
  tools: ReturnType<typeof registeredTools>,
): string[] {
  return tools.map(({ definition }) => definition.name);
}

/** Pi 的流函数签名。用类型提取而非手写，避免与上游签名漂移。 */
type SessionStreamFunction = AgentSession['agent']['streamFunction'];
/** Pi 的轮次终结回调。上游允许不装，所以原实现可能是 undefined。 */
type SessionFinishTurn = NonNullable<AgentSession['agent']['finishTurn']>;

/**
 * 宿主对 Pi 会话对象的改写声明。
 *
 * Pi 把 `Agent` 的 `toolExecution` / `streamFunction` / `finishTurn` 暴露成可写字段。
 * 只有传了值的字段才被改写，其余保持 Pi 默认；赋值集中在本文件，避免分散赋值
 * 让最终生效者取决于 import 顺序。「这轮算不算完成」一类业务判定留在调用方。
 *
 * 当前只用到 `sequentialTools` 与 `initialActiveTools`；后两项是预留的包装点，
 * 替换实现时必须调用 `original`，否则会丢掉 Pi 的原行为。
 */
interface SessionOverrides {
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

/** 按字段安装宿主改写；未给出的字段保持 Pi 原行为。 */
function installSessionOverrides(session: AgentSession, overrides: SessionOverrides): void {
  if (overrides.sequentialTools) session.agent.toolExecution = 'sequential';
  if (overrides.initialActiveTools) session.setActiveToolsByName([...overrides.initialActiveTools]);
  if (overrides.streamFunction) session.agent.streamFunction = overrides.streamFunction(session.agent.streamFunction);
  if (overrides.finishTurn) session.agent.finishTurn = overrides.finishTurn(session.agent.finishTurn);
}

/** 建会话并收敛初始工具集；tools 是能力白名单，可见集合另行设置。 */
export async function createSession(
  options: BangumiRuntimeOptions,
  scope: SessionScope,
  init: SessionFactoryInit,
): Promise<CreatedSession> {
  const resolved = resolveModel(options, scope.modelRuntime);
  const thinkingLevel = options.thinkingLevel ?? resolved.thinkingLevel;
  const tools = registeredTools(scope.services);
  const created = await createAgentSessionFromServices({
    services: scope.services,
    sessionManager: init.sessionManager,
    tools: tools.map(({ definition }) => definition.name),
    ...(init.sessionStartEvent === undefined
      ? {}
      : { sessionStartEvent: init.sessionStartEvent }),
    ...(resolved.model === undefined ? {} : { model: resolved.model }),
    ...(thinkingLevel === undefined ? {} : { thinkingLevel }),
  });
  installSessionOverrides(created.session, {
    initialActiveTools: initialToolNames(tools),
    sequentialTools: true,
  });
  return created;
}
