/**
 * 正文展示工具装配
 *
 * 职责：注册 12 种固定组件的原子发布工具与两步准备工具。
 * 边界：组件校验、缓存与正文发布都在 output/presentation；
 * 这里只交出本轮缓存、装配器与组件目录，并把参数审计落到会话与轨迹。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { createPresentationTools } from '../../../output/presentation/presentation-tools.js';
import type { AgentScope } from '../scope.js';

export function buildPresentationTools(scope: AgentScope): ToolDefinition[] {
  return createPresentationTools(
    scope.presentation.store,
    scope.presentation.assembler,
    scope.presentation.catalog,
    (audit, context) => scope.presentation.recordArguments(audit, context),
    () => scope.model(),
  );
}
