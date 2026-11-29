/**
 * 工具注册表：本应用注册到 Pi 的全部工具，只在这里登记与装配
 *
 * 职责：一张表回答「有哪些工具组、每组由谁装配、按什么顺序声明」。
 * 边界：表只建立标识到实现的对应，不写任何工具内部逻辑。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { BANGUMI_TOOLS } from '../../../bangumi/index.js';
import type { AgentScope } from '../scope.js';
import { buildBangumiTools } from './mcp-read.js';

export type AgentToolEffect = 'read';

export type RegistrableTool = ToolDefinition<any, any, any>;

export type AgentToolGroupId = 'bangumi-read';

export interface AgentToolGroup {
  readonly id: AgentToolGroupId;
  readonly title: string;
  readonly summary: string;
  readonly effect: AgentToolEffect;
  readonly names: () => readonly string[];
  readonly build: (scope: AgentScope) => readonly RegistrableTool[];
}

/** 只读业务工具：6 个聚合入口，全量对模型可见。 */
const bangumiRead: AgentToolGroup = {
  id: 'bangumi-read',
  title: 'Bangumi 只读工具',
  summary: '作品、角色、人物、章节、评论与公开收藏的聚合查询。',
  effect: 'read',
  names: () => BANGUMI_TOOLS.map((tool) => tool.name),
  build: buildBangumiTools,
};

export const AGENT_TOOL_GROUPS: readonly AgentToolGroup[] = [bangumiRead];

export interface AgentToolGroupSummary {
  readonly id: AgentToolGroupId;
  readonly title: string;
  readonly summary: string;
  readonly effect: AgentToolEffect;
  readonly toolNames: readonly string[];
}

export interface AgentToolRegistration {
  readonly groups: readonly AgentToolGroupSummary[];
  readonly toolNames: readonly string[];
}

/** 不装配、只看清单：自检与可视化从这里取数据。 */
export function describeAgentTools(): AgentToolGroupSummary[] {
  return AGENT_TOOL_GROUPS.map((group) => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    toolNames: group.names(),
  }));
}

/** 唯一注册入口：按表装配、交给 Pi，并返回本次注册事实。 */
export function registerAgentTools(scope: AgentScope): AgentToolRegistration {
  const groups: AgentToolGroupSummary[] = [];
  const toolNames: string[] = [];
  for (const group of AGENT_TOOL_GROUPS) {
    const tools = group.build(scope);
    assertMatchesTable(group, tools);
    for (const tool of tools) scope.pi.registerTool(tool);
    groups.push({
      id: group.id,
      title: group.title,
      summary: group.summary,
      effect: group.effect,
      toolNames: tools.map((tool) => tool.name),
    });
    toolNames.push(...tools.map((tool) => tool.name));
  }
  return { groups, toolNames };
}

/** 表与装配结果必须一致：漏改一处就在启动时暴露。 */
function assertMatchesTable(group: AgentToolGroup, tools: readonly RegistrableTool[]): void {
  const registered = new Set(tools.map((tool) => tool.name));
  const declared = new Set(group.names());
  const missing = [...declared].filter((name) => !registered.has(name));
  const extra = [...registered].filter((name) => !declared.has(name));
  if (missing.length || extra.length)
    throw new Error(`工具组 ${group.id} 的注册清单与装配结果不一致（缺 ${missing.join(', ') || '无'}；多 ${extra.join(', ') || '无'}）。`);
}
