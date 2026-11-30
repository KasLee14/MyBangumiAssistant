/**
 * TagCloud 展示元数据
 *
 * 职责：登记 标签云 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 标签云 */
export const tagCloudMeta = {
  title: '标签云',
  usage: '展示标签及其使用人数：条目标签、热门标签。',
  toolName: 'render_tag_cloud',
  root: 'array',
} as const satisfies ContentMeta;