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
  usage: '展示条目的键值信息栏：放送日期、制作公司、话数等。',
  toolName: 'render_info_box',
  root: 'object',
} as const satisfies ContentMeta;