/**
 * Pi 扩展工厂
 *
 * 职责：一次扩展装配的唯一入口：建作用域，注册会话标题与 6 个只读工具。
 * 边界：只表达注册顺序；工具声明在 tools/，提示词在 prompt.ts。
 */
import type { ExtensionFactory } from '@earendil-works/pi-coding-agent';
import { registerSessionTitles } from '../session/index.js';
import type { BangumiExtensionConfig } from './config.js';
import { createAgentScope } from './scope.js';
import { registerAgentTools } from './tools/index.js';

export type { BangumiExtensionConfig };

export function createBangumiExtension(config: BangumiExtensionConfig): ExtensionFactory {
  return (pi) => {
    const scope = createAgentScope(pi, config);
    registerSessionTitles(pi, config.generateSessionTitle, (ctx, message, type) => ctx.ui.notify(message, type));
    registerAgentTools(scope);
  };
}
