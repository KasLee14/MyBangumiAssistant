/**
 * 社区工具名单
 *
 * 职责：固定 8 个社区读取工具的名字与判定，供目录、桥接与输出校验共用。
 * 边界：只含名字；工具声明、输入 schema 与输出派生留在 community/ 域内。
 */

export const COMMUNITY_TOOL_NAMES = [
  'get_subject_comments',
  'get_subject_reviews',
  'get_blog_details',
  'get_blog_comments',
  'get_subject_topics',
  'get_subject_topic_details',
  'get_subject_topic_replies',
  'read_community_content',
] as const;

const names = new Set<string>(COMMUNITY_TOOL_NAMES);

export function isCommunityTool(name: string): boolean {
  return names.has(name);
}
