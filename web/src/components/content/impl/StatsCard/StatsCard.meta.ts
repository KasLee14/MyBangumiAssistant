/**
 * StatsCard 展示元数据
 *
 * 职责：登记 统计 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 统计 */
export const statsCardMeta = {
  title: '统计',
  usage: '展示评分分布、收藏构成、年度统计等一组数值；可用 headline 突出主数字。',
  toolName: 'render_stats_card',
  root: 'object',
} as const satisfies ContentMeta;