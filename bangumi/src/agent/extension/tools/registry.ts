/**
 * 工具注册表：本应用注册到 Pi 的全部工具，只在这里登记与装配
 *
 * 职责：一张表回答「有哪些工具组、每组由谁装配、按什么顺序声明」。
 * 边界：表只建立标识到实现的对应，不写任何工具内部逻辑。
 *
 * 改工具时的入口：
 * - 新增一组工具：在下表加一条记录，并新建对应的装配文件；
 * - 调整工具顺序：挪动表项；
 * - 新增/删除单个底层 MCP 工具：改 `mcp/catalog/catalog.ts`，本表按 `effect` 自动跟随；
 * - 做工具可视化：`describeAgentTools()` 直接给出可渲染的清单，不需要构造运行时。
 *
 * 启动期自检：每个组的 `names()` 必须与装配结果一致，不一致即抛错，
 * 避免「表上写着有、实际没注册」这种可视化页面与运行时各说各话的漂移。
 */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { TOOL_DEFINITIONS } from '../../../mcp/catalog/catalog.js';
import { BANGUMI_TOOL_DISCOVERY_NAME } from '../../../mcp/catalog/tool-discovery.js';
import { BATCH_TOOL_NAME } from '../../../mcp/write/batch-write.js';
import { COMPONENT_READ_TOOL_NAMES } from '../../../output/presentation/component-tools.js';
import { PRESENTATION_TOOL_NAMES } from '../../../output/presentation/presentation-contract.js';
import type { AgentScope } from '../scope.js';
import { buildDiscoveryTools } from './discovery.js';
import { buildComponentTools } from './component.js';
import { buildMcpReadTools } from './mcp-read.js';
import { buildPresentationTools } from './presentation.js';
import { buildSkillTools } from './skill.js';
import { buildWriteTools } from './write.js';

/** 工具组的性质：决定可视化分组与「读/写」语义。 */
export type AgentToolEffect =
  | 'read'
  | 'write'
  | 'presentation'
  | 'discovery'
  | 'skill';

/**
 * 注册表只关心「能交给 Pi 注册」这一层：各装配函数保留自己的具体参数泛型，
 * 汇到一张表时必须擦除，否则不同 Schema 的工具无法同构数组存放。
 */
export type RegistrableTool = ToolDefinition<any, any, any>;

export type AgentToolGroupId =
  | 'bangumi-read'
  | 'bangumi-discovery'
  | 'component-spec'
  | 'presentation'
  | 'write-batch'
  | 'skill-read';

export interface AgentToolGroup {
  /** 稳定标识：可视化页面的锚点，改名即破坏外部引用 */
  readonly id: AgentToolGroupId;
  /** 中文标题 */
  readonly title: string;
  /** 一句话职责 */
  readonly summary: string;
  readonly effect: AgentToolEffect;
  /** 工具名清单；只用来比对与展示，装配结果才是运行时事实 */
  readonly names: () => readonly string[];
  /** 装配：返回顺序即 Pi 的声明顺序 */
  readonly build: (scope: AgentScope) => readonly RegistrableTool[];
}

/** 只读业务工具：底层 MCP 目录里 effect=read 的全部固定工具，按需发现后加载。 */
const bangumiRead: AgentToolGroup = {
  id: 'bangumi-read',
  title: 'Bangumi 业务只读工具',
  summary: '作品、角色、人物、目录、章节、社区与缓存的固定只读查询。',
  effect: 'read',
  names: () =>
    TOOL_DEFINITIONS.filter((tool) => tool.effect === 'read').map(
      (tool) => tool.name,
    ),
  build: buildMcpReadTools,
};

/** 工具发现：按中文用途或工具名搜索索引，并加载下一请求可见的业务工具。 */
const bangumiDiscovery: AgentToolGroup = {
  id: 'bangumi-discovery',
  title: '工具发现',
  summary: '按用途或名称检索未加载的业务工具，并激活下一次请求的 Schema。',
  effect: 'discovery',
  names: () => [BANGUMI_TOOL_DISCOVERY_NAME],
  build: buildDiscoveryTools,
};

/** 组件目录读取：发现组件用途、按需加载固定展示工具。 */
const componentSpec: AgentToolGroup = {
  id: 'component-spec',
  title: '组件契约读取',
  summary: '读取组件用途索引，或按名称加载固定展示工具的 Schema。',
  effect: 'read',
  names: () => COMPONENT_READ_TOOL_NAMES,
  build: buildComponentTools,
};

/** 展示工具：12 种固定组件的原子发布与两步准备。 */
const presentation: AgentToolGroup = {
  id: 'presentation',
  title: '正文展示工具',
  summary: '按已核实的缓存事实发布组件与正文，维护本轮完成前缀。',
  effect: 'presentation',
  names: () => PRESENTATION_TOOL_NAMES,
  build: buildPresentationTools,
};

/** 唯一写入工具：所有账户修改都必须经由这一条完整计划提交。 */
const writeBatch: AgentToolGroup = {
  id: 'write-batch',
  title: '批量写入',
  summary: '提交完整写入计划；授权、额度、回读与恢复都在宿主侧完成。',
  effect: 'write',
  names: () => [BATCH_TOOL_NAME],
  build: buildWriteTools,
};

/** Skill 读取：Pi 原生 read 工具收紧到应用策略目录。 */
const skillRead: AgentToolGroup = {
  id: 'skill-read',
  title: '应用 Skill 读取',
  summary: '读取应用自带策略目录内的 Markdown，不开放其他文件。',
  effect: 'skill',
  names: () => ['read'],
  build: buildSkillTools,
};

/** 注册顺序即工具声明顺序；新增一组工具只在这里加一条。 */
export const AGENT_TOOL_GROUPS: readonly AgentToolGroup[] = [
  bangumiRead,
  bangumiDiscovery,
  componentSpec,
  presentation,
  writeBatch,
  skillRead,
];

/** 供可视化与自检使用的组清单，不含运行时依赖。 */
export interface AgentToolGroupSummary {
  readonly id: AgentToolGroupId;
  readonly title: string;
  readonly summary: string;
  readonly effect: AgentToolEffect;
  readonly toolNames: readonly string[];
}

/** 一次注册的事实：组清单与实际注册的工具名。 */
export interface AgentToolRegistration {
  readonly groups: readonly AgentToolGroupSummary[];
  readonly toolNames: readonly string[];
}

/** 不装配、只看清单：工具可视化页面与结构自检都从这里取数据。 */
export function describeAgentTools(): AgentToolGroupSummary[] {
  return AGENT_TOOL_GROUPS.map((group) => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    toolNames: group.names(),
  }));
}

/**
 * 唯一注册入口：按表装配、交给 Pi，并返回本次注册事实。
 *
 * Trace 包装在这里统一套上，装配函数不需要知道记录逻辑，
 * 也就不会出现「新加的工具忘了包一层」。
 */
export function registerAgentTools(scope: AgentScope): AgentToolRegistration {
  const groups: AgentToolGroupSummary[] = [];
  const toolNames: string[] = [];
  for (const group of AGENT_TOOL_GROUPS) {
    const tools = group.build(scope);
    assertMatchesTable(group, tools);
    for (const tool of tools) {
      scope.pi.registerTool(scope.trace.wrapTool(tool));
      toolNames.push(tool.name);
    }
    groups.push({
      id: group.id,
      title: group.title,
      summary: group.summary,
      effect: group.effect,
      toolNames: tools.map((tool) => tool.name),
    });
  }
  return { groups, toolNames };
}

/** 表与装配结果必须一致：漏改一处就在启动时暴露，而不是等界面对不上。 */
function assertMatchesTable(
  group: AgentToolGroup,
  tools: readonly RegistrableTool[],
): void {
  const registered = new Set(tools.map((tool) => tool.name));
  const declared = new Set(group.names());
  const missing = [...declared].filter((name) => !registered.has(name));
  const extra = [...registered].filter((name) => !declared.has(name));
  if (missing.length || extra.length)
    throw new Error(
      `工具组 ${group.id} 的注册清单与装配结果不一致（缺 ${missing.join(', ') || '无'}；多 ${extra.join(', ') || '无'}）。`,
    );
}
