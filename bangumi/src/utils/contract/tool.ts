/**
 * 工具契约：跨域共享的纯类型
 *
 * 位置：tools/ 的工具面、utils/agent 的装配、utils/web 的呈现三方共用同一种形状。
 * 边界：只放类型，不含实现与运行时依赖；工具族词汇归这里，不归某一侧。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { BangumiClient } from '../bangumi/client.js';

/**
 * 工具族：由工具面按工具名声明的粗分类。
 *
 * 它只服务呈现（过程区图标与活动分类），不参与任何业务判定。
 */
export type ToolFamily =
  | 'calendar'
  | 'search'
  | 'candidate'
  | 'detail'
  | 'image'
  | 'list'
  | 'single'
  | 'write'
  | 'batch'
  | 'tools';

/** 一个工具的呈现规格：中文标题、工具族与参数摘要字段。 */
export interface ToolPresentation {
  /** 中文标题；浏览器直接显示，不做映射。 */
  readonly title: string;
  readonly family: ToolFamily;
  /** 参数摘要字段，按优先级取第一个可用值。 */
  readonly summaryKeys: readonly string[];
}

/** 目录页里一个工具的注册事实。 */
export interface ToolCatalogEntry {
  readonly name: string;
  /** 模型侧说明，与注册进 Pi 的 description 同源。 */
  readonly description: string;
  /** JSON Schema，由输入契约投影而来。 */
  readonly parameters: unknown;
  readonly exposure: string;
  readonly defaultActive: boolean;
  readonly executionMode: string;
  readonly presentation: ToolPresentation;
}

/** 目录页里一组工具：组标题、说明、性质与成员。 */
export interface ToolCatalogGroup {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  /** 只读工具只有 read 一种性质。 */
  readonly effect: 'read' | 'write';
  readonly tools: readonly ToolCatalogEntry[];
}

/** 工具目录：宿主唯一一份注册事实，供 /api/tools 与过程区呈现消费。 */
export type ToolCatalog = readonly ToolCatalogGroup[];

/** 注入形态：把工具面注册进一次 Pi 扩展。 */
export type ToolInstaller = (pi: ExtensionAPI, client: BangumiClient) => void;

/** 宿主注入契约：入口交给底层装配的全部工具面事实。 */
export interface HostCapability {
  /** 工具注册：建扩展时调用，把工具装进 Pi。 */
  readonly installTools: ToolInstaller;
  /** 面向模型的全局路由文案，拼进系统提示词。 */
  readonly instructions: string;
  /** 工具目录：/api/tools 与过程区呈现的唯一数据源。 */
  readonly catalog: ToolCatalog;
}
