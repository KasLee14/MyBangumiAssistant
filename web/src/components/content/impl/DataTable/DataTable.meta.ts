/**
 * DataTable 展示元数据
 *
 * 职责：登记 数据表格 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 数据表格 */
export const dataTableMeta = {
  title: '数据表格',
  usage: '展示多行多列的结构化数据：章节列表、修订记录、目录条目。',
  toolName: 'render_data_table',
  root: 'object',
} as const satisfies ContentMeta;