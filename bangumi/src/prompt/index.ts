/**
 * 提示词入口
 *
 * 职责：把固定文案与路由说明拼成整段系统提示词，供入口一次注入。
 * 边界：只做拼接；文案在 system.ts 与 instructions.ts，下传与装配不在本目录。
 */
import { BANGUMI_INSTRUCTIONS } from './instructions.js';
import { composeSystemPrompt } from './system.js';

/** 模型实际收到的系统提示词正文（不含 Pi 追加的工作目录段）。 */
export const BANGUMI_SYSTEM_PROMPT = composeSystemPrompt(BANGUMI_INSTRUCTIONS);
