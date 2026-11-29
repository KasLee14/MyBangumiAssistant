/**
 * 宿主入口
 *
 * 职责：全宿主唯一入口：把工具清单与系统提示词注入宿主编排，其余全部封装在 utils/。
 * 边界：只表达注入；参数解析、装配、投影、分派与释放都在 utils/launcher，不在这里出现。
 */
import { BANGUMI_SYSTEM_PROMPT } from './prompt/index.js';
import { BANGUMI_TOOLS } from './tools/index.js';
import { runHost } from './utils/launcher/index.js';

/** 唯一入口：注入工具清单与系统提示词，交给宿主编排 */
export function launcherMain(
  argv = process.argv.slice(2),
  systemPrompt = BANGUMI_SYSTEM_PROMPT,
): Promise<number> {
  return runHost(argv, {
    tools: BANGUMI_TOOLS,
    systemPrompt,
  });
}
