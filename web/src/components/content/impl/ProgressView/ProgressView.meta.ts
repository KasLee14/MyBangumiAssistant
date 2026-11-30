/**
 * ProgressView 展示元数据
 *
 * 职责：登记 进度 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 进度 */
export const progressViewMeta = {
  title: '进度',
  usage: '展示观看进度：已完成话数、章节网格与当前话。',
  toolName: 'render_progress_view',
  root: 'object',
} as const satisfies ContentMeta;