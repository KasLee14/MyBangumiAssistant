/**
 * SubjectCards 展示元数据
 *
 * 职责：登记 条目集合 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 条目集合 */
export const subjectCardsMeta = {
  title: '条目集合',
  usage: '展示一组 Bangumi 条目：搜索结果、收藏列表、关联作品。收藏列表场景填 collectionStatus 与 personalRating。',
  toolName: 'render_subject_cards',
  root: 'object',
} as const satisfies ContentMeta;