/**
 * 运行时装配类型
 *
 * 位置：单独成文件，让 session / turn / bindings 之间共享同一套从 Pi 推导的
 * 类型与装配入参，避免每个模块各写一份重复定义，也避免互相 import 实现。
 */
import type { ThinkingLevel } from '@earendil-works/pi-agent-core';
import type { FetchFunction } from '@earendil-works/pi-ai';
import {
  createAgentSessionFromServices,
  createAgentSessionServices,
  type CreateAgentSessionRuntimeFactory,
  type ExtensionFactory,
  type ModelRuntime,
  type SessionManager,
} from '@earendil-works/pi-coding-agent';
import type { ReplyAssembler } from '../../output/presentation/reply-assembler.js';

/** 会话工厂入参由上游定义；这里只做类型提取，不手写重复类型。 */
export type SessionFactoryInit = Parameters<CreateAgentSessionRuntimeFactory>[0];
export type SessionServices = Awaited<
  ReturnType<typeof createAgentSessionServices>
>;
export type CreatedSession = Awaited<
  ReturnType<typeof createAgentSessionFromServices>
>;
export type { ReplyAssembler };
/** 一次轮次终结的入参与结局。 */
export type Turn = Parameters<
  NonNullable<CreatedSession['session']['agent']['finishTurn']>
>[0];
export type FinishOutcome = Awaited<
  ReturnType<NonNullable<CreatedSession['session']['agent']['finishTurn']>>
>;
/** 会话工厂的返回值由上游定义：展开 created 后补 services 与 diagnostics。 */
export type CreateRuntimeResult = Awaited<
  ReturnType<CreateAgentSessionRuntimeFactory>
>;

/** 一次运行时装配的入参：目录、扩展与模型覆盖 */
export interface BangumiRuntimeOptions {
  /** 会话工作目录 */
  cwd: string;
  /** 隔离的 Pi 目录；auth.json 与 models.json 在这里 */
  agentDir: string;
  /** 扩展工厂；由 launcher 注入工具与命令 */
  extension: ExtensionFactory;
  /** 已有会话；省略则新建 */
  sessionManager?: SessionManager;
  /** 覆盖提供方；省略用默认 */
  provider?: string;
  /** 覆盖模型；省略用默认 */
  model?: string;
  /** 覆盖思考级别；省略用默认 */
  thinkingLevel?: ThinkingLevel;
  /** 共享的模型运行时；新会话复用可免重读密钥 */
  modelRuntime?: ModelRuntime;
  /** 注入的 HTTP 传输；省略则不注入 */
  fetch?: FetchFunction;
}
