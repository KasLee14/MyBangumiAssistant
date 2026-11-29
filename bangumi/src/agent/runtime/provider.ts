/**
 * 提供方传输注入
 *
 * 职责：把宿主依赖（HTTP 传输、错误脱敏）包在 Pi 的原生 Provider 外层。
 * 边界：只处理「一次模型请求如何发出、失败如何脱敏」；协议解析、重试与工具循环
 * 都归 Pi；模型选择与思考级别在 session.ts。
 */
import { join } from 'node:path';
import {
  type Api,
  type ApiStreamOptions,
  type AssistantMessageEventStream,
  type FetchFunction,
  type JsonObject,
  type Model,
  type Provider,
  type TranscriptContext,
} from '@earendil-works/pi-ai';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { lazyStream } from '../../pi/index.js';
import { credentialValues, redact, registerCredentials, sanitizeErrorDiagnostic } from '../../support/errors.js';
import {
  assistantErrorDiagnostic,
  classifyProviderFailure,
  rememberErrorDebug,
  withAssistantDiagnostic,
} from '../../support/error-diagnostic.js';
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
      useActualRequestModel(context, model);
      return protectProviderErrors(
        model,
        () =>
          provider.stream(model, context, {
            ...options,
            ...(fetch ? { fetch } : {}),
            maxRetries: 0,
          } as ApiStreamOptions<T>),
        options?.apiKey,
      );
    },
    streamSimple: (model, context, options) => {
      useActualRequestModel(context, model);
      return protectProviderErrors(
        model,
        () =>
          provider.streamSimple(model, context, {
            ...options,
            ...(fetch ? { fetch } : {}),
            maxRetries: 0,
          }),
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
