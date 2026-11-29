/**
 * 工具目录组装
 *
 * 职责：把注入的工具目录投影成浏览器可展示的视图。
 * 边界：只读目录事实，不执行工具，不持有运行时。
 */
import type { ToolCatalog, ToolCatalogEntry } from '../contract/tool.js';
import type { ToolCatalogEntryView, ToolCatalogGroupView, ToolCatalogView } from '../web/protocol.js';

/** 一个目录项：注册事实与呈现规格同源投影 */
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

/** 组装宿主工具目录；顺序与工具清单一致 */
export function toolCatalogView(catalog: ToolCatalog, instructions: string): ToolCatalogView {
  const groups: ToolCatalogGroupView[] = catalog.map((group) => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    tools: group.tools.map((tool) => entryView(tool, group.effect)),
  }));
  return { instructions, groups };
}
