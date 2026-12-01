/**
 * 提示词入口
 *
 * 职责：把身份、工具路由与回答方式按顺序拼成整段系统提示词，供入口一次注入。
 * 边界：只做拼接；文案在 parts/，下传与装配不在本目录。
 */
import { BANGUMI_INSTRUCTIONS } from './parts/instructions.js';
import { ANSWER_STYLE_PROMPT, IDENTITY_PROMPT } from './parts/system.js';

/** 模型实际收到的系统提示词正文（不含 Pi 追加的工作目录段）。 */
export const BANGUMI_SYSTEM_PROMPT = [IDENTITY_PROMPT, BANGUMI_INSTRUCTIONS, ANSWER_STYLE_PROMPT].join(
  '\n\n',
);
