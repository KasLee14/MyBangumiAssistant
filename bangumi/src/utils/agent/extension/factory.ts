/**
 * Pi 扩展工厂
 *
 * 职责：一次扩展装配的唯一入口：建作用域，注册会话标题，再把工具注册交给注入的函数。
 * 边界：只表达注册顺序；不认识具体工具，工具面由入口注入。
 */
import type { ExtensionFactory } from '@earendil-works/pi-coding-agent';
import { registerSessionTitles } from '../session/index.js';
import type { BangumiExtensionConfig } from './config.js';
import { createAgentScope } from './scope.js';

export type { BangumiExtensionConfig };

export function createBangumiExtension(config: BangumiExtensionConfig): ExtensionFactory {
  return (pi) => {
    const scope = createAgentScope(pi, config);
    registerSessionTitles(pi, config.generateSessionTitle, (ctx, message, type) => ctx.ui.notify(message, type));
    config.installTools(pi, scope.client);
  };
}
