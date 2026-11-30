/**
 * QuoteBlock 展示元数据
 *
 * 职责：登记 引用块 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 引用块 */
export const quoteBlockMeta = {
  title: '引用块',
  usage: '展示需要保真的原文、日志或 JSON；mono 为 true 时等宽。',
  toolName: 'render_quote_block',
  root: 'object',
} as const satisfies ContentMeta;