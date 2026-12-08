/**
 * 扩展装配作用域
 *
 * 职责：一次扩展装配内唯一的状态持有者：配置、只读客户端与当前模型。
 * 边界：不注册工具、事件或命令；注册顺序由 factory.ts 表达。
 */
import type { Api, Model } from '@earendil-works/pi-ai';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

import { BangumiClient } from '../../bangumi/index.js';
import type { BangumiExtensionConfig } from './config.js';

export interface AgentScope {
  readonly pi: ExtensionAPI;
  readonly config: BangumiExtensionConfig;
  readonly client: BangumiClient;
  model(): Model<Api> | undefined;
  observeModel(model: Model<Api> | undefined): void;
}

export function createAgentScope(pi: ExtensionAPI, config: BangumiExtensionConfig): AgentScope {
  // 注入了共用代理就传给客户端，保证 launcher 与 Pi 模型请求走同一实例。
  const client =
    config.client ??
    new BangumiClient({
      timeoutMs: config.timeoutMs,
      ...(config.proxyManager === undefined ? {} : { proxyManager: config.proxyManager })
    });
  let currentModel: Model<Api> | undefined;
  if (config.client === undefined) {
    pi.on('session_shutdown', () => {
      void client.close();
    });
  }
  return {
    pi,
    config,
    client,
    model: () => currentModel,
    observeModel(model) {
      currentModel = model;
    }
  };
}
