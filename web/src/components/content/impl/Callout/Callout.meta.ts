/**
 * Callout 展示元数据
 *
 * 职责：登记 状态提示 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 状态提示 */
export const calloutMeta = {
  title: '状态提示',
  usage: '展示一条状态提示：仅用于失败、警告或进行中；成功状态用正文，不要调用。',
  toolName: 'render_callout',
  root: 'object',
} as const satisfies ContentMeta;