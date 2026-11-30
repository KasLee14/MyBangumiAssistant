/**
 * InfoBox 展示元数据
 *
 * 职责：登记 信息栏 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 信息栏 */
export const infoBoxMeta = {
  title: '信息栏',
  usage: '展示条目或人物的键值资料栏；仅在用户明确要求整理资料，或 infobox 至少 6 行时使用。只列用户问到的字段，不要补用户没问的。',
  toolName: 'render_info_box',
  root: 'object',
} as const satisfies ContentMeta;