/**
 * 工具目录组装
 *
 * 职责：把注入的工具清单投影成目录与浏览器可展示的视图。
 * 边界：只读声明事实，不执行工具，不持有运行时；清单本身由入口注入。
 */
import type {
  ToolCatalogEntryView,
  ToolCatalogGroupView,
  ToolCatalogView,
  ToolFamily
} from '@bgm/contract';
import { TOOL_FAMILY } from '@bgm/contract';

import { toolBlueprint } from '../agent/index.js';
import type {
  BangumiTool,
  ToolCatalog,
  ToolCatalogEntry,
  ToolCatalogGroup
} from '../contract/tool.js';

/** 查询工具组 */
const READ_GROUP = {
  id: 'bangumi-read',
  title: '查询工具',
  summary: 'Bangumi 公开数据、AniBT 资源、AGE 播放、订阅选项与下载状态的只读查询。',
  effect: 'read'
} as const;

/** 本地操作组 */
const WRITE_GROUP = {
  id: 'bangumi-local',
  title: '本机操作',
  summary:
    '把作品加入本地订阅、保存自动追更规则、检查更新与管理 qBittorrent 任务；不改 Bangumi 账户。',
  effect: 'write'
} as const;

/** 工具名到工具族：契约里没登记就启动失败 */
function familyOf(name: string): ToolFamily {
  const family = (TOOL_FAMILY as Readonly<Record<string, ToolFamily | undefined>>)[name];
  if (family === undefined) throw new Error(`工具没有登记工具族：${name}。`);
  return family;
}

/** 一个工具声明 → 目录项：注册形状取自 blueprint，呈现规格与族取自声明与契约 */
function catalogEntry(tool: BangumiTool): ToolCatalogEntry {
  const blueprint = toolBlueprint(tool);
  return {
    name: blueprint.name,
    description: blueprint.description,
    parameters: blueprint.parameters,
    exposure: blueprint.exposure ?? 'direct',
    defaultActive: blueprint.defaultActive ?? true,
    executionMode: blueprint.executionMode ?? 'default',
    family: familyOf(tool.name),
    presentation: tool.presentation,
    ...(tool.api === undefined ? {} : { api: tool.api })
  };
}

/** 一个目录项 → 浏览器视图；读写性质取自所属分组 */
function entryView(tool: ToolCatalogEntry, effect: 'read' | 'write'): ToolCatalogEntryView {
  return {
    name: tool.name,
    title: tool.presentation.title,
    family: tool.family,
    summaryKeys: [...tool.presentation.summaryKeys],
    description: tool.description,
    parameters: tool.parameters as ToolCatalogEntryView['parameters'],
    exposure: tool.exposure,
    defaultActive: tool.defaultActive,
    executionMode: tool.executionMode,
    access: effect,
    ...(tool.api === undefined ? {} : { api: tool.api })
  };
}

/** 声明清单 → 工具目录：查询组 + 本地订阅组 */
export function buildToolCatalog(tools: readonly BangumiTool[]): ToolCatalog {
  const query = tools.filter(
    tool =>
      (tool.presentation.effect ?? 'read') !== 'write' &&
      (tool.presentation.group ?? 'read') !== 'display'
  );
  const local = tools.filter(tool => tool.presentation.effect === 'write');
  const groups: ToolCatalogGroup[] = [{ ...READ_GROUP, tools: query.map(catalogEntry) }];
  if (local.length > 0) groups.push({ ...WRITE_GROUP, tools: local.map(catalogEntry) });
  return groups;
}

/** 组装宿主工具目录视图；顺序与工具清单一致 */
export function toolCatalogView(catalog: ToolCatalog, systemPrompt: string): ToolCatalogView {
  const groups: ToolCatalogGroupView[] = catalog.map(group => ({
    id: group.id,
    title: group.title,
    summary: group.summary,
    effect: group.effect,
    tools: group.tools.map(tool => entryView(tool, group.effect))
  }));
  return { systemPrompt, groups };
}
