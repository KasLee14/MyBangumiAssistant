/**
 * 工具族与工具名映射
 *
 * 职责：定义族字面量与工具名到族的唯一映射，两端共用。
 * 边界：只服务呈现，不含工具清单与实现。
 */
export type ToolFamily = 'calendar' | 'search' | 'detail' | 'list' | 'write' | 'tools';

/** 工具名到族的唯一映射 */
export const TOOL_FAMILY = {
  search_subjects: 'search',
  search_persons: 'search',
  search_characters: 'search',
  search_releases: 'search',
  get_calendar: 'calendar',
  browse_subjects: 'list',
  get_details: 'detail',
  get_relations: 'list',
  get_subject_comments: 'tools',
  get_user_collections: 'list',
  get_subscriptions: 'list',
  manage_subscription: 'write'
} as const satisfies Record<string, ToolFamily>;

/** 全部工具名 */
export type ToolName = keyof typeof TOOL_FAMILY;

/** 查询工具名（路由表第一层键） */
export type QueryToolName = Exclude<ToolName, 'get_subscriptions' | 'manage_subscription'>;
