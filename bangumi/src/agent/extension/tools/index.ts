/**
 * 工具入口：改工具只从这里进
 *
 * 位置：扩展域内所有工具的唯一导出面。新增一组工具只改 registry.ts 的表，
 * 这个文件跟着列出新的装配函数即可。
 * 边界：不写装配逻辑，只再导出注册表与清单查询。
 */
export {
  AGENT_TOOL_GROUPS,
  describeAgentTools,
  registerAgentTools,
} from './registry.js';
export type {
  AgentToolEffect,
  AgentToolGroup,
  AgentToolGroupId,
  AgentToolGroupSummary,
  AgentToolRegistration,
  RegistrableTool,
} from './registry.js';
