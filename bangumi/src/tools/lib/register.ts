/**
 * 工具注册：把清单交给 Pi 扩展
 *
 * 职责：按 catalog 顺序注册工具，并在启动期断言「清单 = 实际注册结果」。
 * 边界：只做循环与断言；形状转换在 blueprint，清单在 catalog。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { BangumiClient } from '../../utils/bangumi/client.js';
import { toolDefinition } from './blueprint.js';
import { BANGUMI_TOOLS, TOOL_GROUPS } from './catalog.js';

/** 本次注册事实：组摘要与工具名序列。 */
export interface ToolRegistration {
  readonly groups: readonly { id: string; title: string; summary: string; effect: string; toolNames: readonly string[] }[];
  readonly toolNames: readonly string[];
}

/** 唯一注册入口：按清单装配、交给 Pi，并返回本次注册事实。 */
export function registerBangumiTools(pi: ExtensionAPI, client: BangumiClient): ToolRegistration {
  const registered: string[] = [];
  for (const tool of BANGUMI_TOOLS) {
    pi.registerTool(toolDefinition(tool, client));
    registered.push(tool.name);
  }
  assertMatchesCatalog(registered);
  return {
    groups: TOOL_GROUPS.map((group) => ({
      id: group.id,
      title: group.title,
      summary: group.summary,
      effect: group.effect,
      toolNames: group.tools.map((tool) => tool.name),
    })),
    toolNames: registered,
  };
}

/** 清单与装配结果必须一致：漏改一处就在启动时暴露。 */
function assertMatchesCatalog(registered: readonly string[]): void {
  const registeredNames = new Set(registered);
  const declared = new Set(TOOL_GROUPS.flatMap((group) => group.tools.map((tool) => tool.name)));
  const missing = [...declared].filter((name) => !registeredNames.has(name));
  const extra = [...registeredNames].filter((name) => !declared.has(name));
  if (missing.length || extra.length)
    throw new Error(`工具目录与注册清单不一致（缺 ${missing.join(', ') || '无'}；多 ${extra.join(', ') || '无'}）。`);
}
