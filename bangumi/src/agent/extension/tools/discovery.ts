/**
 * 工具发现装配
 *
 * 职责：注册 `discover_bangumi_tools`，让模型按用途检索并加载业务工具。
 * 边界：装载规则（哪些名字算业务工具、如何遍历索引）在
 * `mcp/catalog/tool-discovery.ts`；这里只提供 Pi 句柄与当前模型。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { createBangumiToolDiscovery } from '../../../mcp/catalog/tool-discovery.js';
import type { AgentScope } from '../scope.js';

export function buildDiscoveryTools(scope: AgentScope): ToolDefinition[] {
  return [createBangumiToolDiscovery(scope.pi, () => scope.model())];
}
