/**
 * 工具面入口
 *
 * 位置：全宿主唯一维护面：模型看到的工具清单、路由文案与注入函数都从这里取。
 * 边界：只做再导出；工具实现在 impl/，清单与投影在 lib/。
 */
export { BANGUMI_TOOLS, TOOL_GROUPS } from './lib/catalog.js';
export { BANGUMI_INSTRUCTIONS } from './lib/instructions.js';
export { registerBangumiTools, type ToolRegistration } from './lib/register.js';
export type { BangumiTool } from './lib/contract.js';
export { bangumiToolBlueprint, toolDefinition, type BangumiToolBlueprint } from './lib/blueprint.js';
