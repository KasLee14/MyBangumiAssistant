/**
 * 工具目录组装
 *
 * 职责：把注入的工具清单投影成目录与浏览器可展示的视图。
 * 边界：只读声明事实，不执行工具，不持有运行时；清单本身由入口注入。
 */
import { toolBlueprint } from '../agent/index.js';
import type { BangumiTool, ToolCatalog, ToolCatalogEntry } from '../contract/tool.js';
import type { ToolCatalogEntryView, ToolCatalogGroupView, ToolCatalogView } from '../web/protocol.js';

/** 查询工具组 */
const READ_GROUP = {
  id: 'bangumi-read',
  title: 'Bangumi 只读工具',
  summary: '作品、角色、人物、章节、评论与公开收藏的聚合查询。',
  effect: 'read',
} as const;

/** 展示工具组 */
const DISPLAY_GROUP = {
  id: 'bangumi-display',
  title: '内容展示',
  summary: '把查询结果展示成卡片；不访问额外数据，也不修改任何东西。',
  effect: 'read',
} as const;

/** 一个工具声明 → 目录项：注册形状取自 blueprint，呈现规格取自声明 */
function catalogEntry(tool: BangumiTool): ToolCatalogEntry {
  const blueprint = toolBlueprint(tool);
  return {
    name: blueprint.name,
    description: blueprint.description,
    parameters: blueprint.parameters,
    exposure: blueprint.exposure ?? 'direct',
    defaultActive: blueprint.defaultActive ?? true,
    executionMode: blueprint.executionMode ?? 'default',
    presentation: tool.presentation,
  };
}

/** 一个目录项 → 浏览器视图；读写性质取自所属分组 */
function entryView(tool: ToolCatalogEntry, effect: 'read' | 'write'): ToolCatalogEntryView {
  return {
    name: tool.name,
    title: tool.presentation.title,
    family: tool.presentation.family,
    summaryKeys: [...tool.presentation.summaryKeys],
    description: tool.description,
    parameters: tool.parameters as unknown as ToolCatalogEntryView['parameters'],
    exposure: tool.exposure,
    defaultActive: tool.defaultActive,
    executionMode: tool.executionMode,
    access: effect,
  };
}

/** 声明清单 → 工具目录：查询组在前，展示组在后 */
export function buildToolCatalog(tools: readonly BangumiTool[]): ToolCatalog {
  const query = tools.filter(tool => (tool.presentation.group ?? 'read') === 'read');
  const display = tools.filter(tool => tool.presentation.group === 'display');
  return [
    { ...READ_GROUP, tools: query.map(catalogEntry) },
    ...(display.length > 0 ? [{ ...DISPLAY_GROUP, tools: display.map(catalogEntry) }] : []),
  ];
}

/** 组装宿主工具目录视图；顺序与工具清单一致 */
export function toolCatalogView(catalog: ToolCatalog, systemPrompt: string): ToolCatalogView {
  const groups: ToolCatalogGroupView[] = catalog.map((group) => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    tools: group.tools.map((tool) => entryView(tool, group.effect)),
  }));
  return { systemPrompt, groups };
}
