/**
 * 扩展能力登记
 *
 * 职责：把扩展工厂里装配出来的运行时能力挂到 Pi 句柄上，供请求期绑定回取。
 * 边界：只做句柄到能力的映射；能力的创建留在各自的装配模块。
 *
 * 为什么不用导出变量：Pi 的会话工厂会为不同会话调用同一个扩展工厂，能力必须按
 * 句柄区分，否则并发会话会互相覆盖对方正在使用的装配器。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { Api, Model } from '@earendil-works/pi-ai';
import type { ResourceContentResolver } from '../../output/content/resource-content.js';
import type { ComponentCatalogState } from '../../output/presentation/component-catalog.js';
import type { ReplyAssembler } from '../../output/presentation/reply-assembler.js';

const extensionResolvers = new WeakMap<ExtensionAPI, ResourceContentResolver>();
const extensionCatalogs = new WeakMap<ExtensionAPI, ComponentCatalogState>();
const extensionAssemblers = new WeakMap<ExtensionAPI, ReplyAssembler>();
const extensionModelSetters = new WeakMap<ExtensionAPI, (model: Model<Api>) => void>();

/** 一次装配要登记的运行时能力；四项都由扩展工厂在同一轮装配里创建。 */
export interface ExtensionCapabilities {
  /** 缓存资源解析器：按当前读取轮次校验资源引用 */
  resolver: ResourceContentResolver;
  /** 组件目录状态：缓存已加载 Schema 与本轮引用校验 */
  catalog: ComponentCatalogState;
  /** 正文装配器：维护稳定回答 ID 与完成前缀 */
  assembler: ReplyAssembler;
  /** 记录本次请求实际使用的模型，供展示工具按模型能力投影 */
  setModel: (model: Model<Api>) => void;
}

/** 登记本轮能力；重复装配同一句柄时以最后一次为准。 */
export function bindExtensionCapabilities(
  pi: ExtensionAPI,
  capabilities: ExtensionCapabilities,
): void {
  extensionResolvers.set(pi, capabilities.resolver);
  extensionCatalogs.set(pi, capabilities.catalog);
  extensionAssemblers.set(pi, capabilities.assembler);
  extensionModelSetters.set(pi, capabilities.setModel);
}

export function extensionResourceResolver(
  pi: ExtensionAPI,
): ResourceContentResolver | undefined {
  return extensionResolvers.get(pi);
}

export function extensionComponentCatalog(
  pi: ExtensionAPI,
): ComponentCatalogState | undefined {
  return extensionCatalogs.get(pi);
}

export function extensionReplyAssembler(
  pi: ExtensionAPI,
): ReplyAssembler | undefined {
  return extensionAssemblers.get(pi);
}

export function extensionRequestModelSetter(
  pi: ExtensionAPI,
): ((model: Model<Api>) => void) | undefined {
  return extensionModelSetters.get(pi);
}
