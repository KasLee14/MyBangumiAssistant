/**
 * 工具目录组装
 *
 * 职责：把注册表、工具蓝图与过程区视图合并成浏览器可展示的目录。
 * 边界：只读注册事实，不执行工具，不持有运行时。
 */
import { BANGUMI_INSTRUCTIONS, BANGUMI_TOOLS } from '../bangumi/index.js';
import {
  bangumiToolBlueprint,
  describeAgentTools,
  type AgentToolEffect,
} from '../agent/extension/tools/index.js';
import type {
  ToolCatalogEntryView,
  ToolCatalogGroupView,
  ToolCatalogView,
} from '../web/protocol.js';
import { toolSpec } from '../web/tool-view.js';

/** 一个工具的目录项：注册定义与过程区视图同源投影 */
function toolEntry(name: string, effect: AgentToolEffect): ToolCatalogEntryView {
  const tool = BANGUMI_TOOLS.find((candidate) => candidate.name === name);
  if (tool === undefined) throw new Error(`工具目录与注册表不一致：缺少 ${name}。`);
  const blueprint = bangumiToolBlueprint(tool);
  const view = toolSpec(name);
  return {
    name: blueprint.name,
    title: view.title,
    family: view.family,
    summaryKeys: [...view.summaryKeys],
    description: blueprint.description,
    parameters: blueprint.parameters as unknown as ToolCatalogEntryView['parameters'],
    exposure: blueprint.exposure ?? 'direct',
    defaultActive: blueprint.defaultActive ?? true,
    executionMode: blueprint.executionMode ?? 'default',
    access: effect,
  };
}

/** 组装宿主工具目录；顺序与注册表一致 */
export function toolCatalogView(): ToolCatalogView {
  const groups: ToolCatalogGroupView[] = describeAgentTools().map((group) => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    tools: group.toolNames.map((name) => toolEntry(name, group.effect)),
  }));
  return { instructions: BANGUMI_INSTRUCTIONS, groups };
}
