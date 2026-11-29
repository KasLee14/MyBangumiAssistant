/**
 * 工具注册
 *
 * 职责：把 tools/index.ts 收束的单一对象逐项交给 catalog 的注册器；顺序即对外目录顺序。
 * 边界：只遍历与校验，不持有任何工具声明；重复名与总数在启动期失败。
 */

import { TOOLS } from '../tools/index.js';
import type { ToolRegistrar } from './schema-kit.js';

/** 注册全部工具；tools/index.ts 的书写顺序就是目录顺序。 */
export function registerToolDefinitions(tool: ToolRegistrar): void {
  const seen = new Set<string>();
  for (const definition of Object.values(TOOLS)) {
    if (seen.has(definition.name)) throw new Error(`工具名重复：${definition.name}`);
    seen.add(definition.name);
    tool(definition);
  }
  if (seen.size !== 71) throw new Error(`Bangumi MCP 工具数量错误：${seen.size}`);
}
