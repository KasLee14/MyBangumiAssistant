/**
 * 内容展示工具
 *
 * 职责：装配对模型可见的展示工具；11 张卡片退场后为空列表。
 * 边界：只做装配；字段、校验与场景文案由 content 契约给（当前是空契约）。
 */
import type { BangumiTool } from '../../../utils/contract/tool.js';

/** 对模型可见的展示工具：契约里已没有 `exposed: true` 的卡片 */
export const CONTENT_TOOLS: readonly BangumiTool[] = [];
