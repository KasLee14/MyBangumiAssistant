/**
 * 宿主入口
 *
 * 职责：全宿主唯一入口：把工具清单、系统提示词、工具契约与动态段注入宿主编排。
 * 边界：只表达注入与对账；参数解析、装配、投影、分派与释放都在 utils/launcher。
 */
import {
  assertToolPromptCoverage,
  BANGUMI_PROMPT_NOTES,
  BANGUMI_PROMPT_SECTIONS,
  BANGUMI_SYSTEM_PROMPT,
  BANGUMI_TOOL_PROMPTS,
} from './prompt/index.js';
import { assertToolResultCoverage, BANGUMI_TOOLS } from './tools/index.js';
import { runHost } from './utils/launcher/index.js';

/** 唯一入口：注入工具清单、系统提示词与工具契约，交给宿主编排 */
export function launcherMain(
  argv = process.argv.slice(2),
  systemPrompt = BANGUMI_SYSTEM_PROMPT,
): Promise<number> {
  // 清单与契约必须同源；缺一个就带病启动，宁可在入口停住。
  assertToolPromptCoverage(BANGUMI_TOOLS.map((tool) => tool.name));
  assertToolResultCoverage(BANGUMI_TOOLS);
  return runHost(argv, {
    tools: BANGUMI_TOOLS,
    systemPrompt,
    promptSections: BANGUMI_PROMPT_SECTIONS,
    toolPrompts: BANGUMI_TOOL_PROMPTS,
    promptNotes: BANGUMI_PROMPT_NOTES,
  });
}
