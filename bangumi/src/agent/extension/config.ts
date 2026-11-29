/**
 * 扩展配置契约
 *
 * 位置：单独成文件，让「扩展工厂」「MCP 连接」「写入边界」都只依赖配置形状，
 * 不依赖扩展工厂本体，避免三者之间出现运行时环。
 */
import type { ProxyOptions } from '../../support/proxy.js';
import type { ProxyController } from '../../support/proxy-controller.js';
import type { InteractionChannel } from '../../interaction/index.js';
import type { AccountSessionStore } from '../../login/index.js';
import type { McpCallClient } from '../../mcp/bridge/index.js';
import type { WriteRateLimiter } from '../../mcp/tools/write/lib/write-rate-limit.js';
import type { WriteJournal } from '../../mcp/tools/write/lib/write-journal.js';
import type { TaskQueue } from '../../support/task-queue.js';
import type { TraceOptions } from '../../tracing/schema.js';
import type { SessionTitleGenerator } from '../session/index.js';

export interface BangumiExtensionConfig {
  authDir: string;
  timeoutMs: number;
  proxy: ProxyOptions | ProxyController;
  channel?: InteractionChannel;
  /** 仅用于本地集成测试，不加载真实账户。 */
  client?: McpCallClient & { close?(): Promise<void> };
  store?: AccountSessionStore;
  /** 离线测试可注入标题生成器，不请求真实模型。 */
  generateSessionTitle?: SessionTitleGenerator;
  /** Web 宿主的所有会话共用账户操作队列。 */
  accountQueue?: TaskQueue;
  /** 启动器全部会话共享实际网络阶段额度；注入离线 client 默认不启用真实等待。 */
  writeLimiter?: WriteRateLimiter;
  /** 独立于 Pi 分支与会话的账户写入事实。 */
  writeJournal?: WriteJournal;
  /** 启动器默认启用本地日志；嵌入宿主和离线测试可省略。 */
  trace?: TraceOptions;
}
