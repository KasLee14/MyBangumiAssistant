/**
 * 只读业务工具装配
 *
 * 职责：把 MCP 门面接到 Pi 工具目录，按固定目录登记所有 effect=read 的工具。
 * 边界：输入校验、输出校验与错误分类都在 mcp/bridge/pi-tools.ts；
 * 这里只交出本轮查询状态与当前模型两个宿主能力。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { createReadTools } from '../../../mcp/tools/bridge/index.js';
import type { AgentScope } from '../scope.js';

export function buildMcpReadTools(scope: AgentScope): ToolDefinition[] {
  return createReadTools(
    scope.connection.facade,
    {
      collectionQueries: scope.readTurn.queries,
      owner: () => scope.readTurn.id(),
    },
    { model: () => scope.model() },
  );
}
