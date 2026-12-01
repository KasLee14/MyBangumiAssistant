/**
 * 提示词入口
 *
 * 职责：把系统段、工具段与动态段组装成唯一配置，并渲染成注入用的提示词。
 * 边界：只做组装与渲染；文案在 parts/ 与 tools/，注入在 src/launcherMain.ts。
 */
import type { PromptConfig, PromptSection } from '../utils/contract/prompt.js';
import { renderPromptSections } from '../utils/text/index.js';
import { TOOL_RESULT_PROTOCOL, TOOL_ROUTING, TOOL_RULES } from './parts/instructions.js';
import { PROMPT_NOTES } from './parts/notes.js';
import { ANSWER_STYLE, IDENTITY } from './parts/system.js';
import { RESULT_VIEW, VIEW_CATALOG } from './parts/view.js';
import { TOOL_PROMPTS } from './tools/index.js';

/** 整套提示词配置：系统段顺序、工具段映射与动态段。 */
export const PROMPT_CONFIG: PromptConfig = {
  /** 系统提示词的段顺序：身份 → 路由 → 规则 → 协议 → 视图 → 展示 → 回答方式。 */
  system: [IDENTITY, TOOL_ROUTING, TOOL_RULES, TOOL_RESULT_PROTOCOL, VIEW_CATALOG, RESULT_VIEW, ANSWER_STYLE],
  tool: TOOL_PROMPTS,
  notes: PROMPT_NOTES,
};

/** 模型实际收到的系统提示词正文（不含 Pi 追加的工作目录段）。 */
export const BANGUMI_SYSTEM_PROMPT = renderPromptSections(PROMPT_CONFIG.system);

/** 系统提示词的分段原文，/api/prompts 用。 */
export const BANGUMI_PROMPT_SECTIONS = PROMPT_CONFIG.system;

/** 工具名到调用时披露段的映射，由入口注入扩展。 */
export const BANGUMI_TOOL_PROMPTS: Readonly<Record<string, PromptSection>> = PROMPT_CONFIG.tool;

/** 结果驱动的动态段，与工具段一起注入扩展。 */
export const BANGUMI_PROMPT_NOTES = PROMPT_CONFIG.notes;

export { assertToolPromptCoverage } from './tools/index.js';
