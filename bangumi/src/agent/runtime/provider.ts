/**
 * 提供方传输注入
 *
 * 职责：把宿主依赖（HTTP 传输、内容解码、资源解析、错误脱敏、历史投影）
 * 包在 Pi 的原生 Provider 外层。
 * 边界：只处理「一次模型请求如何发出、如何投影」；
 * 重试、工具循环、协议解析都归 Pi；模型选择与思考级别在 session.ts。
 */
import { join } from 'node:path';
import {
  type Api,
  type ApiStreamOptions,
  type AssistantMessageEventStream,
  type FetchFunction,
  type Model,
  type Provider,
  type TranscriptContext,
  type JsonObject,
} from '@earendil-works/pi-ai';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { lazyStream } from '../../pi/index.js';
import {
  credentialValues,
  redact,
  registerCredentials,
  sanitizeErrorDiagnostic,
} from '../../support/errors.js';
import { withContentConstraint } from '../../output/provider/provider-options.js';
import { decodeProviderOutput } from '../../output/provider/provider-output.js';
import {
  assistantErrorDiagnostic,
  classifyProviderFailure,
  rememberErrorDebug,
  withAssistantDiagnostic,
} from '../../support/error-diagnostic.js';
import {
  resourceResolverFor,
} from '../../output/content/resource-content.js';
import { projectTranscriptForModel } from '../../output/model/model-context.js';
import { effectiveToolConstraintModel } from '../../support/provider-tool-arguments.js';
import { useActualRequestModel } from './request-model.js';
import type { BangumiRuntimeOptions } from './types.js';

/** 给供应商终止错误补脱敏诊断，不改写原始流事件。 */
function protectProviderErrors(
  model: Model<Api>,
  start: () => AssistantMessageEventStream,
  apiKey: string | undefined,
): AssistantMessageEventStream {
  if (apiKey) registerCredentials([apiKey]);
  // 仅处理 Pi 已规范化的终止错误，不解析或改写供应商 SSE。
  return lazyStream(model, async () => ({
    async *[Symbol.asyncIterator]() {
      for await (const event of lazyStream(model, async () => start())) {
        if (event.type === "error") {
          const diagnostic =
            assistantErrorDiagnostic(event.error) ??
            classifyProviderFailure(event.error);
          if (!assistantErrorDiagnostic(event.error))
            rememberErrorDebug(
              diagnostic,
              new Error(event.error.errorMessage ?? "模型请求失败。"),
            );
          const safe = sanitizeErrorDiagnostic(diagnostic);
          const message = {
            ...event.error,
            errorMessage: redact(
              event.error.errorMessage ?? "模型请求失败。",
              credentialValues(),
            ),
          };
          yield {
            ...event,
            error: assistantErrorDiagnostic(event.error)
              ? {
                  ...message,
                  diagnostics: message.diagnostics!.map((item) =>
                    item.type === "bangumi_error"
                      ? {
                          ...item,
                          details: {
                            diagnostic: safe as unknown as JsonObject,
                          },
                        }
                      : item,
                  ),
                }
              : withAssistantDiagnostic(message, safe),
          };
        } else yield event;
      }
    },
  }));
}

/** 仅注入 HTTP 传输；模型协议、流解析和工具循环均由 Pi 实现。 */
export function withProviderFetch(
  provider: Provider,
  fetch?: FetchFunction,
): Provider {
  return {
    ...provider,
    stream: <T extends Api>(
      model: Model<T>,
      context: TranscriptContext,
      options?: ApiStreamOptions<T>,
    ) => {
      model = effectiveToolConstraintModel(model);
      useActualRequestModel(context, model);
      const resolver = resourceResolverFor(context),
        projected = projectTranscriptForModel(context, resolver);
      return protectProviderErrors(
        model,
        () =>
          decodeProviderOutput(
            model,
            context,
            options,
            (observePayload) =>
              provider.stream(
                model,
                projected,
                withContentConstraint(model, context, {
                  ...options,
                  ...(fetch ? { fetch } : {}),
                  maxRetries: 0,
                  onPayload: async (payload, callbackModel) => {
                    const replacement = await options?.onPayload?.(
                      payload,
                      callbackModel,
                    );
                    observePayload(replacement ?? payload);
                    return replacement;
                  },
                } as ApiStreamOptions<T>),
              ),
            resolver,
          ),
        options?.apiKey,
      );
    },
    streamSimple: (model, context, options) => {
      model = effectiveToolConstraintModel(model);
      useActualRequestModel(context, model);
      const resolver = resourceResolverFor(context),
        projected = projectTranscriptForModel(context, resolver);
      return protectProviderErrors(
        model,
        () =>
          decodeProviderOutput(
            model,
            context,
            options,
            (observePayload) =>
              provider.streamSimple(
                model,
                projected,
                withContentConstraint(model, context, {
                  ...options,
                  ...(fetch ? { fetch } : {}),
                  maxRetries: 0,
                  onPayload: async (payload, callbackModel) => {
                    const replacement = await options?.onPayload?.(
                      payload,
                      callbackModel,
                    );
                    observePayload(replacement ?? payload);
                    return replacement;
                  },
                }),
              ),
            resolver,
          ),
        options?.apiKey,
      );
    },
    ...(provider.fetchDeferred
      ? {
          fetchDeferred: (model, handle, options) =>
            protectProviderErrors(
              model,
              () =>
                provider.fetchDeferred!(model, handle, {
                  ...options,
                  ...(fetch ? { fetch } : {}),
                  maxRetries: 0,
                }),
              options?.apiKey,
            ),
        }
      : {}),
    ...(provider.cancelDeferred
      ? {
          cancelDeferred: (model, handle, options) =>
            provider.cancelDeferred!(model, handle, {
              ...options,
              ...(fetch ? { fetch } : {}),
            }),
        }
      : {}),
  };
}

/** 已注入 fetch 的运行时记录，避免重复注册 provider */
const injectedRuntimes = new WeakMap<ModelRuntime, FetchFunction | undefined>();

/** 共享的 ModelRuntime 只注入一次；换了 fetch 才重新注册。 */
function installProviderFetch(
  runtime: ModelRuntime,
  fetch: FetchFunction | undefined,
): void {
  // 必须带 has()：fetch 为 undefined 时 get() 也返回 undefined，会误判为已注入。
  if (injectedRuntimes.has(runtime) && injectedRuntimes.get(runtime) === fetch)
    return;
  for (const provider of [...runtime.getProviders()]) {
    // 是否启用依据每次请求的有效系统标记；共享运行时不共享解码器状态。
    runtime.registerNativeProvider(withProviderFetch(provider, fetch));
  }
  injectedRuntimes.set(runtime, fetch);
}

/** 建或复用 ModelRuntime，并把传输注入共享运行时。 */
export async function openModelRuntime(
  options: BangumiRuntimeOptions,
  agentDir: string,
): Promise<ModelRuntime> {
  const runtime =
    options.modelRuntime ??
    (await ModelRuntime.create({
      authPath: join(agentDir, "auth.json"),
      modelsPath: join(agentDir, "models.json"),
      allowModelNetwork: false,
    }));
  installProviderFetch(runtime, options.fetch);
  return runtime;
}
