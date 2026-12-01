/**
 * 提示词入口
 *
 * 职责：把六段系统文案按顺序渲染成整段提示词，并导出工具契约映射供入口注入。
 * 边界：只做渲染与再导出；文案在 parts/ 与 tools/，注入在 src/launcherMain.ts。
 */
import type { PromptSection } from '../utils/contract/prompt.js';
import { renderPromptSections } from '../utils/text/index.js';
import { TOOL_RESULT_PROTOCOL, TOOL_ROUTING, TOOL_RULES } from './parts/instructions.js';
import { ANSWER_STYLE, IDENTITY } from './parts/system.js';
import { RESULT_VIEW, VIEW_CATALOG } from './parts/view.js';
import { TOOL_PROMPTS } from './tools/index.js';

/** 系统提示词的段顺序：身份 → 路由 → 规则 → 协议 → 视图 → 展示 → 回答方式。 */
export const SYSTEM_SECTIONS: readonly PromptSection[] = [
  IDENTITY,
  TOOL_ROUTING,
  TOOL_RULES,
  TOOL_RESULT_PROTOCOL,
  VIEW_CATALOG,
  RESULT_VIEW,
  ANSWER_STYLE,
];

/** 模型实际收到的系统提示词正文（不含 Pi 追加的工作目录段）。 */
export const BANGUMI_SYSTEM_PROMPT = renderPromptSections(SYSTEM_SECTIONS);

/** 工具名到调用时披露段的映射，由入口注入扩展。 */
export const BANGUMI_TOOL_PROMPTS: Readonly<Record<string, PromptSection>> = TOOL_PROMPTS;

export { assertToolPromptCoverage } from './tools/index.js';
