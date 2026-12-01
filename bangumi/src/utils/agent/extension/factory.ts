/**
 * Pi 扩展工厂
 *
 * 职责：一次扩展装配的唯一入口：建作用域，注册会话标题，再把注入的工具清单装进 Pi。
 * 边界：只表达注册顺序；不认识具体工具，清单由入口注入。
 */
import type { ExtensionFactory } from '@earendil-works/pi-coding-agent';
import { registerSessionTitles } from '../session/index.js';
import { toolDefinition } from './blueprint.js';
import type { BangumiExtensionConfig } from './config.js';
import { installToolPromptDisclosure } from './disclosure.js';
import { createAgentScope } from './scope.js';

export type { BangumiExtensionConfig };

export function createBangumiExtension(config: BangumiExtensionConfig): ExtensionFactory {
  return (pi) => {
    const scope = createAgentScope(pi, config);
    registerSessionTitles(pi, config.generateSessionTitle, (ctx, message, type) => ctx.ui.notify(message, type));
    // 工具契约只在调用后随结果披露，初始系统提示词里没有。
    installToolPromptDisclosure(pi, config.toolPrompts, config.promptNotes);
    const cache = new Map<string, string>();
    const shown = new Set<string>();
    pi.on('agent_start', () => {
      cache.clear();
      shown.clear();
    });
    // 声明即注册：清单与注册结果同源，不存在漏注册的第三种状态。
    for (const tool of config.tools) pi.registerTool(toolDefinition(tool, scope.client, cache, shown));
  };
}
