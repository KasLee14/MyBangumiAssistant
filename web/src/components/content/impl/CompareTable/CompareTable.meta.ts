/**
 * CompareTable 展示元数据
 *
 * 职责：登记 修改对比 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 修改对比 */
export const compareTableMeta = {
  title: '修改对比',
  usage: '展示修改前后对比；只在有 before / after 时使用。',
  toolName: 'render_compare_table',
  root: 'object',
} as const satisfies ContentMeta;