/**
 * 扩展配置契约
 *
 * 位置：只描述扩展装配需要的输入，避免装配、工具与运行时之间出现类型环。
 * 边界：不持有实现；默认值由创建方决定，工具清单由调用方注入。
 */
import type { BangumiClient } from '../../bangumi/index.js';
import type { PromptNoteRule, PromptSection } from '../../contract/prompt.js';
import type { BangumiTool, ToolServices } from '../../contract/tool.js';
import type { AutoProxyManager } from '../../proxy/index.js';
import type { SessionTitleGenerator } from '../session/index.js';

export interface BangumiExtensionConfig {
  /** 单次上游请求超时。 */
  timeoutMs: number;
  /** 本机数据目录；订阅等本地工具写这里。 */
  agentDir: string;
  /** 工具声明清单：由入口注入，扩展只负责把它们装进 Pi。 */
  tools: readonly BangumiTool[];
  /** 工具名到调用时披露段的映射：由入口注入，入口已对账。 */
  toolPrompts: Readonly<Record<string, PromptSection>>;
  /** 结果驱动的动态段：与工具段一起在调用成功后披露。 */
  promptNotes: readonly PromptNoteRule[];
  /** 离线测试可注入标题生成器，不请求真实模型。 */
  generateSessionTitle?: SessionTitleGenerator;
  /** 本人 Bangumi username；每轮读取，null 表示还没配置。 */
  profile?: () => string | null;
  /** 业务服务槽位：运行时建好后填入，工具执行时读取 */
  services?: { readonly current?: ToolServices | undefined } | undefined;
  /** 仅用于集成测试，不创建真实网络客户端。 */
  client?: BangumiClient;
  /** 与 launcher 的模型请求共用同一自动代理实例；不注入时客户端自建。 */
  proxyManager?: AutoProxyManager;
}
