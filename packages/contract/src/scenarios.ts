/**
 * 工具场景
 *
 * 职责：七个查询工具各自“什么时候用”的一句话，提示词路由与工具页共用。
 * 边界：只放场景文案；工具名与参数在工具声明里。
 */
import type { QueryToolName } from './tool-family.js';

/** 工具名 → 场景（顺序即提示词路由顺序） */
export const TOOL_SCENARIOS: Readonly<Record<QueryToolName, string>> = {
  search_subjects: '有明确关键词，找作品',
  search_persons: '有明确关键词，找现实人物或公司',
  search_characters: '有明确关键词，找虚构角色',
  get_releases: '已知作品 ID，找 AniBT 可下载资源与版本',
  get_calendar: '没有关键词，看当季每日放送',
  browse_subjects: '没有关键词，按类型、分类、年月、排行浏览作品',
  get_details: '已知 ID，看单个作品、人物、角色或章节的详情',
  get_relations: '已知 ID，看关联作品、角色、制作人员或章节列表',
  get_subject_comments: '已知作品 ID，看公开吐槽',
  get_user_collections: '已知用户名，看公开收藏；本人可省略用户名',
  resolve_age: '已知作品，找 AGE 在线播放目标'
};
