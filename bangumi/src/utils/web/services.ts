/**
 * Web 进程级服务
 *
 * 职责：模型目录、提供方、凭据与本人账号，一个进程一份。
 * 边界：不持有会话；设置变更后的会话模型回退由 manager 负责。
 */
import { join } from 'node:path';
import type { AgentSession } from '@earendil-works/pi-coding-agent';
import type { Api, Model } from '@earendil-works/pi-ai';
import { AppError, safeError } from '../error/index.js';
import {
  customProviderIds,
  normalizeBaseUrl,
  normalizeModels,
  providerIdFrom,
  readModelsConfig,
  writeModelsConfig,
  type CustomProviderDefinition,
} from './custom-provider.js';
import { normalizeUsername, readProfile, writeProfile } from './profile.js';
import { readMyCollections } from './collections.js';
import { addSubscription, readSubscriptions, refreshSubscriptions, removeSubscription, subscriptionsView } from './subscriptions.js';
import type {
  CatalogRefreshView,
  CustomProviderView,
  ModelsView,
  ModelOptionView,
  MyCollectionsView,
  ProviderDetailView,
  ProviderOptionView,
  ProvidersView,
  ProfileView,
  SubscriptionItem,
  SubscriptionPayload,
  SubscriptionRefreshView,
  SubscriptionsView,
} from '@bgm/contract';

/** Pi 的模型运行时；与 AgentSession 共享同一份。 */
type ModelRuntime = AgentSession['modelRuntime'];

/** 把 Pi 的凭据来源归一到协议里的四态；本机存储与 models.json 内联密钥都算 stored。 */
function authSourceOf(status: { configured: boolean; source?: string }): ProviderOptionView['authSource'] {
  if (!status.configured) return 'none';
  if (status.source === 'runtime') return 'runtime';
  if (status.source === 'environment') return 'environment';
  return 'stored';
}

/** 模型目录刷新的等待上限；超时后返回已生效的部分。 */
const CATALOG_REFRESH_TIMEOUT_MS = 15_000;

/** 一个进程的 Web 服务事实：数据目录、模型运行时与订阅变更回调。 */
export interface WebServicesOptions {
  readonly agentDir: string;
  readonly modelRuntime: ModelRuntime;
  /** 订阅变更后通知；只在 add/remove/refresh 成功后调用。 */
  readonly onSubscriptionsChanged?: (items: SubscriptionItem[]) => void;
}

/** 进程级设置：与会话无关，所有标签页共用。 */
export class WebServices {
  private readonly modelRuntime: ModelRuntime;
  private readonly agentDir: string;
  private readonly onSubscriptionsChanged: ((items: SubscriptionItem[]) => void) | undefined;

  constructor(options: WebServicesOptions) {
    this.modelRuntime = options.modelRuntime;
    this.agentDir = options.agentDir;
    this.onSubscriptionsChanged = options.onSubscriptionsChanged;
  }

  /** 订阅文件变了：把最新列表推给监听者；没有监听者就什么都不做。 */
  private notifySubscriptions(): void {
    this.onSubscriptionsChanged?.(readSubscriptions(this.agentDir));
  }

  /** 可用模型列表；`current` 由调用方按所在会话传入。 */
  modelsView(current: Model<Api> | undefined): ModelsView {
    const models: ModelOptionView[] = this.modelRuntime
      .getAvailableSnapshot()
      .map((candidate) => ({
        provider: candidate.provider,
        model: candidate.id,
        label: `${candidate.provider}/${candidate.id}`,
        current: current !== undefined && current.provider === candidate.provider && current.id === candidate.id,
      }));
    return { models };
  }

  /** 提供方与凭据状态；只读一次 models.json，不扫描会话目录。 */
  providersView(current: Model<Api> | undefined): ProvidersView {
    const customIds = customProviderIds(join(this.agentDir, 'models.json'));
    const providers: ProviderOptionView[] = this.modelRuntime
      .getProviders()
      .map((provider) => {
        const status = this.modelRuntime.getProviderAuthStatus(provider.id);
        return {
          id: provider.id,
          label: provider.id,
          authSource: authSourceOf(status),
          modelCount: this.modelRuntime.getModels(provider.id).length,
          custom: customIds.has(provider.id),
          current: current !== undefined && current.provider === provider.id,
        };
      })
      .sort((left, right) => left.id.localeCompare(right.id));
    return { providers, canPersistCredentials: true };
  }

  /** 本人 Bangumi 账号；只读本机 profile 文件，不联网校验。 */
  profileView(): ProfileView {
    return { username: readProfile(this.agentDir) };
  }

  /** 本人动画在看与想看；未配置账号时返回空列表。 */
  collectionsView(): Promise<MyCollectionsView> {
    return readMyCollections(this.agentDir);
  }

  /** 本地订阅列表；只读本机文件，不联网。 */
  subscriptionsView(): SubscriptionsView {
    return subscriptionsView(this.agentDir);
  }

  /** 新增订阅：拉一次 AniBT 存快照后落盘。 */
  async addSubscription(payload: SubscriptionPayload): Promise<SubscriptionItem> {
    const item = await addSubscription(this.agentDir, payload);
    this.notifySubscriptions();
    return item;
  }

  /** 删除订阅；返回是否真的删掉。 */
  removeSubscription(bgmId: number): boolean {
    const removed = removeSubscription(this.agentDir, bgmId);
    if (removed) this.notifySubscriptions();
    return removed;
  }

  /** 手动刷新订阅：按上次检查时间从旧到新，前 `limit` 条。 */
  async refreshSubscriptions(limit?: number): Promise<SubscriptionRefreshView> {
    const view = await refreshSubscriptions(this.agentDir, limit);
    this.notifySubscriptions();
    return view;
  }

  /** 保存本人账号；写盘后下一轮对话即可生效。 */
  setProfile(username: string): ProfileView {
    const normalized = normalizeUsername(username);
    writeProfile(this.agentDir, normalized);
    return { username: normalized };
  }

  /** 清除本人账号；只清本机记录，不动其它设置。 */
  clearProfile(): ProfileView {
    writeProfile(this.agentDir, null);
    return { username: null };
  }

  /**
   * 刷新 Pi 的模型目录：重读 `models.json`，再按凭据向上游取最新模型条目。
   *
   * 显式传 `allowNetwork: true`：隔离层默认设了 `PI_OFFLINE`，它只影响默认值；
   * 超时后不再等待，返回已经生效的部分。
   */
  async refreshCatalog(): Promise<CatalogRefreshView> {
    const runtime = this.modelRuntime;
    const keys = (): Set<string> =>
      new Set(runtime.getAvailableSnapshot().map((model) => `${model.provider}\u0000${model.id}`));
    const before = keys();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CATALOG_REFRESH_TIMEOUT_MS);
    let result: Awaited<ReturnType<typeof runtime.refresh>>;
    try {
      result = await runtime.refresh({ allowNetwork: true, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    const after = keys();
    return {
      added: [...after].filter((key) => !before.has(key)).length,
      removed: [...before].filter((key) => !after.has(key)).length,
      failed: [...result.errors.keys()],
      timedOut: result.aborted,
    };
  }

  /**
   * 添加或更新自定义提供方：写 models.json → 重载运行时 → 保存密钥。
   *
   * 只支持 OpenAI 兼容的中转站；不带 id 时从 Base URL 的主机名派生，冲突就加序号。
   */
  async addCustomProvider(payload: {
    id?: string;
    baseUrl: string;
    models: string[];
    key: string;
    persist: boolean;
  }): Promise<CustomProviderView> {
    const baseUrl = normalizeBaseUrl(payload.baseUrl);
    const models = normalizeModels(payload.models);
    const path = join(this.agentDir, 'models.json');
    const config = readModelsConfig(path);
    const id = payload.id
      ?? providerIdFrom(baseUrl, new Set(this.modelRuntime.getProviders().map((provider) => provider.id)));
    if (payload.id !== undefined && !(id in config.providers)) {
      throw new AppError('PROVIDER_NOT_FOUND', '该提供方不是自定义提供方。');
    }
    const definition: CustomProviderDefinition = {
      baseUrl,
      api: 'openai-completions',
      models: models.map((model) => ({ id: model })),
    };
    config.providers[id] = definition;
    writeModelsConfig(path, config);
    // 重载 models.json 后新提供方才进目录，setCredential 的前置校验才能通过。
    await this.modelRuntime.refresh({ allowNetwork: false });
    await this.setCredential(id, payload.key, payload.persist);
    return { provider: id, modelCount: models.length };
  }

  /**
   * 读回某个提供方的地址、模型清单与已保存密钥；用于配置弹窗回填。
   *
   * `key` 只对本机凭据存储里的 `api_key` 返回，环境变量与内联密钥都返回空串。
   */
  async providerDetail(provider: string): Promise<ProviderDetailView> {
    const runtime = this.modelRuntime;
    const entry = (await runtime.listCredentials()).find((item) => item.providerId === provider);
    let key = '';
    if (entry?.type === 'api_key') {
      key = (await runtime.getAuth(provider))?.auth.apiKey ?? '';
    }
    return {
      key,
      baseUrl: runtime.getProvider(provider)?.baseUrl ?? '',
      models: runtime.getModels(provider).map((model) => model.id),
    };
  }

  /**
   * 删除一个自定义提供方：清掉 models.json 定义与本机密钥，再重载运行时。
   *
   * 先清凭据再重载：此时运行时里还认得这个提供方，logout 的前置校验才通过。
   */
  async removeCustomProvider(provider: string): Promise<void> {
    const path = join(this.agentDir, 'models.json');
    const config = readModelsConfig(path);
    if (!(provider in config.providers)) {
      throw new AppError('PROVIDER_NOT_FOUND', '该提供方不是自定义提供方。');
    }
    delete config.providers[provider];
    writeModelsConfig(path, config);
    await this.clearCredential(provider);
    await this.modelRuntime.refresh({ allowNetwork: false });
  }

  /**
   * 为某个提供方注入模型密钥。
   *
   * `persist` 为 true 时走 Pi 的凭据登录流程写入本机 `auth.json`；为 false 时只注入
   * 本次运行的运行时凭据。两种方式都不进入会话条目与日志。
   */
  async setCredential(provider: string, key: string, persist: boolean = false): Promise<void> {
    const modelRuntime = this.modelRuntime;
    if (!modelRuntime.getProviders().some((candidate) => candidate.id === provider)) {
      throw new AppError('PROVIDER_NOT_FOUND', '该提供方不在 Pi 的模型目录中。');
    }
    if (persist) {
      try {
        await modelRuntime.login(provider, 'api_key', { prompt: async () => key, notify: () => {} });
      } catch (error) {
        // OAuth-only 提供方没有 api-key 登录方法，Pi 会直接拒绝保存。
        throw new AppError(
          'CREDENTIAL_PERSIST_FAILED',
          `无法把密钥保存到本机：${safeError(error).message}；可以改用「仅本次运行」。`,
        );
      }
      // 落盘后撤掉本次运行的临时覆盖，否则凭据来源会一直显示成「本次运行已填入」。
      await modelRuntime.removeRuntimeApiKey(provider);
    } else {
      await modelRuntime.setRuntimeApiKey(provider, key);
    }
  }

  /**
   * 清除某个提供方保存在本机的密钥。
   *
   * 只删除 Pi 凭据存储（`auth.json`）里的条目：环境变量与 `models.json` 内联密钥都
   * 不受影响，清除后该提供方可能仍然可用，只是换回了另一个来源。
   */
  async clearCredential(provider: string): Promise<void> {
    const modelRuntime = this.modelRuntime;
    if (!modelRuntime.getProviders().some((candidate) => candidate.id === provider)) {
      throw new AppError('PROVIDER_NOT_FOUND', '该提供方不在 Pi 的模型目录中。');
    }
    await modelRuntime.logout(provider);
  }

  /** 当前可用的模型清单；供 manager 在填完密钥后做会话回退。 */
  availableModels(): ReturnType<ModelRuntime['getAvailableSnapshot']> {
    return this.modelRuntime.getAvailableSnapshot();
  }
}
