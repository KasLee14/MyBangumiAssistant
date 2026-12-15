/**
 * 工具结果对账
 *
 * 职责：工具声明的结果种类与跨端契约逐项对账，并校验请求类型挂到结果上。
 * 边界：只读声明事实；不执行工具、不注册、不生成文案。
 */
import { RESULT_SPECS } from '@bgm/contract';
import type { ToolResultKind } from '@bgm/contract';

import type { BangumiTool } from '../../utils/contract/tool.js';

/** 工具清单与结果契约必须一一对应；缺一个或多一个直接抛错。 */
export function assertToolResultCoverage(tools: readonly BangumiTool[]): void {
  const owned = new Map<ToolResultKind, string>();
  for (const tool of tools) {
    const kinds = tool.results ?? [];
    if (tool.api !== undefined && kinds.length === 0) {
      throw new Error(`查询工具 ${tool.name} 未声明任何结果种类。`);
    }
    for (const kind of kinds) {
      const owner = owned.get(kind);
      if (owner !== undefined && owner !== tool.name) {
        throw new Error(`结果 ${kind} 被 ${owner} 与 ${tool.name} 同时声明。`);
      }
      owned.set(kind, tool.name);
      if (RESULT_SPECS[kind].tool !== tool.name) {
        throw new Error(
          `结果 ${kind} 的契约归属是 ${RESULT_SPECS[kind].tool}，与声明它的 ${tool.name} 不一致。`
        );
      }
    }
  }
  const missing = (Object.keys(RESULT_SPECS) as ToolResultKind[]).filter(kind => !owned.has(kind));
  if (missing.length > 0) {
    throw new Error(`结果契约有工具未声明的种类：${missing.join('、')}。`);
  }
  for (const tool of tools) assertVariantKinds(tool);
}

/** 每个请求类型必须挂到一个结果上，且该结果属于本工具。 */
function assertVariantKinds(tool: BangumiTool): void {
  const api = tool.api;
  if (api === undefined) return;
  for (const variant of api.variants) {
    if (RESULT_SPECS[variant.resultKind].tool !== tool.name) {
      throw new Error(
        `工具 ${tool.name} 的请求类型 ${variant.key} 指向结果 ${variant.resultKind}，该结果属于 ${RESULT_SPECS[variant.resultKind].tool}。`
      );
    }
  }
}
