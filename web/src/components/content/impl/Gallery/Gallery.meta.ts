/**
 * Gallery 展示元数据
 *
 * 职责：登记 横向列表 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 横向列表 */
export const galleryMeta = {
  title: '横向列表',
  usage: '展示横向封面或人物列表：角色、制作人员、相关条目。',
  toolName: 'render_gallery',
  root: 'object',
} as const satisfies ContentMeta;