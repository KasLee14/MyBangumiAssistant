/**
 * 宿主入口
 *
 * 职责：全宿主唯一入口：把工具清单、系统提示词、工具契约与动态段注入宿主编排。
 * 边界：只表达注入与对账；参数解析、装配、投影、分派与释放都在 utils/launcher。
 */
import {
  BANGUMI_PROMPT_NOTES,
  BANGUMI_PROMPT_SECTIONS,
  BANGUMI_SYSTEM_PROMPT,
  BANGUMI_TOOL_CONTRACTS,
  buildToolPrompts,
} from './prompt/index.js';
import { assertToolResultCoverage, BANGUMI_TOOLS } from './tools/index.js';
import { runHost } from './utils/launcher/index.js';

/** 唯一入口：注入工具清单、系统提示词与工具契约，交给宿主编排 */
export function launcherMain(
  argv = process.argv.slice(2),
  systemPrompt = BANGUMI_SYSTEM_PROMPT,
): Promise<number> {
  // 结果对账：声明的结果种类必须都有展示规格，否则渲染契约时取不到视图名。
  assertToolResultCoverage(BANGUMI_TOOLS);
  // 契约渲染：清单对齐与示例校验都在这里，失败即启动失败。
  const toolPrompts = buildToolPrompts(BANGUMI_TOOLS);
  return runHost(argv, {
    tools: BANGUMI_TOOLS,
    systemPrompt,
    promptSections: BANGUMI_PROMPT_SECTIONS,
    toolPrompts,
    toolContracts: BANGUMI_TOOL_CONTRACTS,
    promptNotes: BANGUMI_PROMPT_NOTES,
  });
}
