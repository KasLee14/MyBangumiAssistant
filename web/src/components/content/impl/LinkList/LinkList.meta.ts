/**
 * LinkList 展示元数据
 *
 * 职责：登记 链接列表 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 链接列表 */
export const linkListMeta = {
  title: '链接列表',
  usage: '展示一组参考链接：相关条目、资料来源、外部页面。一次最多 6 条，只列用户要的层级。',
  toolName: 'render_link_list',
  root: 'object',
} as const satisfies ContentMeta;