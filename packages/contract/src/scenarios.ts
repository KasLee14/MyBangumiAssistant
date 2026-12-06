/**
 * 工具场景
 *
 * 职责：七个查询工具各自“什么时候用”的一句话，提示词路由与工具页共用。
 * 边界：只放场景文案；工具名与参数在工具声明里。
 */
import type { QueryToolName } from './tool-results.js';

/** 工具名 → 场景（顺序即提示词路由顺序） */
export const TOOL_SCENARIOS: Readonly<Record<QueryToolName, string>> = {
  search: '有明确关键词，找作品、人物或角色',
  search_releases: '需要动画种子或字幕组资源，按番名搜蜜柑计划',
  browse: '没有关键词，看当季放送表，或按类型、分类、年月、排行浏览',
  get_details: '已知 ID，看单个作品、人物、角色或章节的详情',
  get_relations: '已知 ID，看关联作品、角色、制作人员或章节列表',
  get_subject_comments: '已知作品 ID，看公开吐槽',
  get_user_collections: '已知用户名，看公开收藏',
};
