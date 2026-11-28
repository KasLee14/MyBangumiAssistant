/**
 * 事件入口
 *
 * 位置：扩展域内所有 Pi 事件注册的唯一导出面。
 * 边界：只表达注册顺序；每类事件的分组在各自文件。
 */

import type { AgentScope } from '../scope.js';
import { registerLifecycleEvents } from './lifecycle.js';
import { registerPresentationEvents } from './presentation.js';
import { registerToolEvents } from './tools.js';

export function registerAgentEvents(scope: AgentScope): void {
  registerLifecycleEvents(scope);
  registerPresentationEvents(scope);
  registerToolEvents(scope);
}
