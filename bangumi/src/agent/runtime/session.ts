/**
 * 会话创建
 *
 * 职责：解析模型与思考级别，建 Pi 会话，并收敛本轮可见的工具集合。
 * 边界：工具「能不能用」由工具注册表决定（能力白名单 = 全部已注册工具），
 * 这里只决定「初始对模型可见哪些」与串行执行开关。
 */
import {
  createAgentSessionFromServices,
  resolveCliModel,
} from '@earendil-works/pi-coding-agent';
import { installSessionOverrides } from '../../pi/index.js';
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

/** 初始可见集合：默认活跃且直接暴露的工具，外加一个详情入口。 */
function initialToolNames(
  tools: ReturnType<typeof registeredTools>,
): string[] {
  return [
    ...tools
      .filter(
        ({ definition }) =>
          definition.defaultActive !== false &&
          ["direct", "model-only"].includes(definition.exposure ?? "direct"),
      )
      .map(({ definition }) => definition.name),
    "get_subject_details",
  ];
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
