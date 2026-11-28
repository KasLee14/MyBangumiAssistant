/**
 * 请求期绑定
 *
 * 职责：每次模型请求前，把本轮的展示装配器、资源解析器、组件目录、
 * 实际模型与展示历史绑到请求上下文上。
 * 边界：只做「按请求绑定」；缓存、展示与历史投影的规则都在 output/。
 */
import type { Api, Model, TranscriptContext } from '@earendil-works/pi-ai';
import type { SessionManager } from '@earendil-works/pi-coding-agent';
import { installSessionOverrides } from '../../pi/index.js';
import {
  extensionComponentCatalog,
  extensionReplyAssembler,
  extensionRequestModelSetter,
  extensionResourceResolver,
} from '../extension/index.js';
import { bindResourceResolver } from '../../output/content/resource-content.js';
import { bindComponentCatalog } from '../../output/presentation/component-catalog.js';
import {
  bindPresentationHistory,
} from '../../output/model/model-context.js';
import {
  PRESENTATION_ENTRY_TYPE,
  bindReplyAssembler,
} from '../../output/presentation/reply-assembler.js';
import { PRESENTATION_MODEL_TOOL_ROLES } from '../../output/presentation/presentation-contract.js';
import { rememberRequestModelTarget } from './request-model.js';
import type { SessionScope } from './services.js';
import type { CreatedSession } from './types.js';

/** 每次模型请求前绑定上下文：展示、资源、目录、历史各自独立。 */
export function installRequestBindings(
  scope: SessionScope,
  session: CreatedSession,
): void {
  installSessionOverrides(session.session, {
    streamFunction: (original) => (model, context, options) => {
      bindRequestContext(scope, session, context, model);
      return original(model, context, options);
    },
  });
}

/** 每次模型请求前绑定展示、资源、目录与历史上下文 */
function bindRequestContext(
  scope: SessionScope,
  session: CreatedSession,
  context: TranscriptContext,
  model: Model<Api>,
): void {
  const extension = scope.extension();
  if (extension) {
    const setModel = extensionRequestModelSetter(extension);
    if (setModel) rememberRequestModelTarget(context, setModel);
    const resolver = extensionResourceResolver(extension);
    if (resolver) bindResourceResolver(context, resolver);
    const catalog = extensionComponentCatalog(extension);
    if (catalog) bindComponentCatalog(context, catalog);
    const assembler = extensionReplyAssembler(extension);
    if (assembler) bindReplyAssembler(context, assembler);
  }
  const history = presentationHistoryInput(session.session.sessionManager, model);
  bindPresentationHistory(context, history.entries, history.options);
}

/** 从会话分支取展示历史来源：已完成展示条目、带来源标记的助手消息、完整转录。 */
function presentationHistoryInput(
  manager: SessionManager,
  model: Model<Api>,
): {
  entries: Parameters<typeof bindPresentationHistory>[1];
  options: Parameters<typeof bindPresentationHistory>[2];
} {
  const branch = manager.getBranch();
  return {
    entries: manager
      .buildContextEntries()
      .flatMap((entry) =>
        entry.type === "custom" && entry.customType === PRESENTATION_ENTRY_TYPE
          ? [entry.data]
          : [],
      ),
    options: {
      sourceMessages: branch.flatMap((entry) =>
        entry.type === "message" &&
        entry.message.role === "assistant" &&
        entry.message.diagnostics?.some(
          (item) => item.type === "bangumi_presentation_source",
        )
          ? [entry.message]
          : [],
      ),
      sourceTranscript: branch.flatMap((entry) =>
        entry.type === "message" &&
        (entry.message.role === "system" ||
          entry.message.role === "user" ||
          entry.message.role === "assistant" ||
          entry.message.role === "toolResult")
          ? [entry.message]
          : [],
      ),
      toolRoles: PRESENTATION_MODEL_TOOL_ROLES,
      model,
    },
  };
}
