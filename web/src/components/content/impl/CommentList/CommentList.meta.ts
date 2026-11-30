/**
 * CommentList 展示元数据
 *
 * 职责：登记 评论列表 的中文名、场景、工具名与根形态。
 * 边界：不含字段类型与渲染。
 */
import type { ContentMeta } from '../../../../types/content';

/** 评论列表 */
export const commentListMeta = {
  title: '评论列表',
  usage: '展示作品公开评论：作者、评分、时间与评论正文。',
  toolName: 'render_comment_list',
  root: 'object',
} as const satisfies ContentMeta;
