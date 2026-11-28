/**
 * 组件契约读取装配
 *
 * 职责：注册 `read_component_index` 与 `read_component_spec`。
 * 边界：组件目录、Schema 与加载状态都在 output/presentation；
 * 这里只把「加载后激活下一次请求」接到 Pi 的 active 工具集。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { createComponentReadTools } from '../../../output/presentation/component-tools.js';
import type { AgentScope } from '../scope.js';

export function buildComponentTools(scope: AgentScope): ToolDefinition[] {
  return createComponentReadTools(scope.presentation.catalog, (names) =>
    scope.pi.setActiveTools([
      ...new Set([...scope.pi.getActiveTools(), ...names]),
    ]),
  );
}
