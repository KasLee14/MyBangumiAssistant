/**
 * 工具契约：跨域共享的纯类型
 *
 * 位置：tools/ 的工具面、utils/agent 的装配、utils/web 的呈现三方共用同一种形状。
 * 边界：只放类型，不含实现与运行时依赖；工具族词汇归这里，不归某一侧。
 */
import type * as z from 'zod';

import type {
  AgeResolveRequest,
  AgeResolveResult,
  DownloadAddView,
  DownloadConnectionView,
  DownloadRemoveView,
  DownloadRevealView,
  DownloadsView,
  DownloadTaskView,
  ResourceListView,
  SubscriptionCheckView,
  SubscriptionDownloadRule,
  SubscriptionItem,
  SubscriptionOptionsView,
  SubscriptionPayload,
  SubscriptionPreviewPayload,
  SubscriptionPreviewView,
  SubscriptionRefreshView,
  SubscriptionsView,
  ToolApiView,
  ToolFamily,
  ToolResultKind
} from '@bgm/contract';

import type { BangumiClient, JsonRecord } from '../bangumi/index.js';
import type { PromptNoteRule, PromptSection, ToolContract } from './prompt.js';

/** 工具族词汇定义在跨端契约包（`@bgm/contract`），这里只转发给宿主内部。 */
export type { ToolFamily };

/** 一个工具的呈现规格：中文标题与参数摘要字段。 */
export interface ToolPresentation {
  /** 中文标题；浏览器直接显示，不做映射。 */
  readonly title: string;
  /** 参数摘要字段，按优先级取第一个可用值。 */
  readonly summaryKeys: readonly string[];
  /** 目录分组；缺省为查询工具 */
  readonly group?: 'read' | 'display';
  /** 读写性质；缺省为只读 */
  readonly effect?: 'read' | 'write';
}

/** 工具执行可用的本地依赖；写本地数据的工具才用到。 */
export interface ToolDeps {
  /** 本机数据目录 */
  readonly agentDir: string;
  /** 与 Web 共用的一份业务服务；未装配时为空 */
  readonly services?: ToolServices | undefined;
}

/** 工具面需要的业务服务集合；WebServices 实现它，工具面只依赖这份接口 */
export interface ToolServices {
  /** 读本机订阅与账号 */
  subscriptionsView(): SubscriptionsView;
  /** 新增订阅 */
  addSubscription(payload: SubscriptionPayload): Promise<SubscriptionItem>;
  /** 删除订阅 */
  removeSubscription(bgmId: number): boolean;
  /** 刷新订阅快照 */
  refreshSubscriptions(limit?: number): Promise<SubscriptionRefreshView>;
  /** 规则可选值 */
  subscriptionOptions(bgmId: number): Promise<SubscriptionOptionsView>;
  /** 规则预览 */
  subscriptionPreview(payload: SubscriptionPreviewPayload): Promise<SubscriptionPreviewView>;
  /** 保存并检查规则 */
  updateSubscriptionDownload(
    bgmId: number,
    rule: SubscriptionDownloadRule | null
  ): Promise<SubscriptionCheckView>;
  /** 立即检查一条订阅 */
  checkSubscription(bgmId: number): Promise<SubscriptionCheckView>;
  /** 下载页数据 */
  downloadView(): Promise<DownloadsView>;
  /** 测试已保存的下载连接 */
  testDownloadConnection(): Promise<DownloadConnectionView>;
  /** 一部作品当前可获取的资源 */
  resourceView(bgmId: number): Promise<ResourceListView>;
  /** 暂停任务 */
  pauseDownload(releaseId: string): Promise<DownloadTaskView>;
  /** 继续任务 */
  resumeDownload(releaseId: string): Promise<DownloadTaskView>;
  /** 重试失败任务 */
  retryDownload(releaseId: string): Promise<DownloadAddView>;
  /** 定位任务目录 */
  revealDownload(releaseId: string): DownloadRevealView;
  /** 移出任务；不删除本地文件 */
  removeDownload(releaseId: string, deleteFiles: boolean): Promise<DownloadRemoveView>;
  /** 解析 AGE 播放目标 */
  resolveAge(request: AgeResolveRequest, signal?: AbortSignal): Promise<AgeResolveResult>;
}

/** 一个工具的全部声明事实：注册、目录与呈现都只从这里投影。 */
export interface BangumiTool {
  readonly name: string;
  /** 模型侧说明，与注册进 Pi 的 description 同源。 */
  readonly description: string;
  readonly presentation: ToolPresentation;
  /** zod 字段表：注册定义与目录页的 JSON Schema 都从它投影。 */
  readonly input: z.ZodRawShape;
  /** 上游 API 事实；查询工具有，本地工具省略。 */
  readonly api?: ToolApiView;
  /** 执行可能产出的结果种类；查询工具必填。 */
  readonly results?: readonly ToolResultKind[];
  /** 执行后跳过自动追随的模型请求 */
  readonly terminate?: boolean;
  execute(
    client: BangumiClient,
    args: unknown,
    signal?: AbortSignal,
    deps?: ToolDeps
  ): Promise<JsonRecord>;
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
  /** 工具族；唯一出处是 `@bgm/contract` 的 `TOOL_FAMILY`。 */
  readonly family: ToolFamily;
  readonly presentation: ToolPresentation;
  /** 上游 API 事实；没有外部请求的工具省略。 */
  readonly api?: ToolApiView;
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

/** 宿主注入契约：入口交给底层装配的全部工具面事实。 */
export interface HostCapability {
  /** 工具声明清单：注册、目录与呈现都只由它投影，是唯一维护面。 */
  readonly tools: readonly BangumiTool[];
  /** 完整系统提示词：入口渲染好后注入，宿主只透传不修改。 */
  readonly systemPrompt: string;
  /** 系统提示词的分段原文：入口注入，/api/prompts 投影用。 */
  readonly promptSections: readonly PromptSection[];
  /** 工具名到调用时披露段的映射；装配前对账，缺一个即启动失败。 */
  readonly toolPrompts: Readonly<Record<string, PromptSection>>;
  /** 工具名到渲染前调用约定的映射；/api/prompts 投影槽位用。 */
  readonly toolContracts: Readonly<Record<string, ToolContract>>;
  /** 结果驱动的动态段；与工具段一起注入扩展。 */
  readonly promptNotes: readonly PromptNoteRule[];
}
