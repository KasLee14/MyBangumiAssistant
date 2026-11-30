/**
 * Timeline 展示元数据
 *
 * 职责：登记 时间线 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 时间线 */
export const timelineMeta = {
  title: '时间线',
  usage: '展示按时间排列的事件或动态：放送时间线、修订历史。',
  toolName: 'render_timeline',
  root: 'object',
} as const satisfies ContentMeta;