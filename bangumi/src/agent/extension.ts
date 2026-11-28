/**
 * Pi 扩展工厂
 *
 * 职责：一次扩展装配的唯一入口：建作用域，然后按固定顺序交给四个注册入口。
 * 边界：这里只表达顺序与选择；工具清单在 tools/registry.ts，事件在 events/，
 * 命令在 commands/，提示词在 prompt.ts。
 *
 * 顺序约束：session-title 先注册（它依赖首个 input 与 agent_settled 的先后），
 * trace 钩子最后注册（同一事件上业务处理器先于观察者执行）。
 */
import type { ExtensionFactory } from '@earendil-works/pi-coding-agent';
import { registerTraceHooks } from '../tracing/pi-hooks.js';
import { registerLoginCommands } from './commands/login.js';
import { registerLifecycleEvents } from './events/lifecycle.js';
import { registerPresentationEvents } from './events/presentation.js';
import { registerToolEvents } from './events/tools.js';
import type { BangumiExtensionConfig } from './extension-config.js';
import { createAgentScope } from './scope.js';
import { registerSessionTitles } from './session-title.js';
import { registerAgentTools } from './tools/registry.js';

export type { BangumiExtensionConfig };
export {
  extensionResourceResolver,
  extensionComponentCatalog,
  extensionReplyAssembler,
  extensionRequestModelSetter,
} from './accessors.js';

/** 注册登录/MCP及受限原生Skill读取；对话、模型、会话和终端全部由Pi拥有。 */
export function createBangumiExtension(
  config: BangumiExtensionConfig,
): ExtensionFactory {
  return (pi) => {
    const scope = createAgentScope(pi, config);
    registerSessionTitles(
      pi,
      config.generateSessionTitle,
      (ctx, message, type) => scope.channel.notify(ctx, message, type),
      scope.trace,
    );
    registerAgentTools(scope);
    registerLifecycleEvents(scope);
    registerPresentationEvents(scope);
    registerToolEvents(scope);
    registerLoginCommands(scope);
    if (config.trace) registerTraceHooks(pi, scope.trace);
  };
}
