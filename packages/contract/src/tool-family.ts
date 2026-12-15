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
  get_releases: 'search',
  get_calendar: 'calendar',
  browse_subjects: 'list',
  get_details: 'detail',
  get_relations: 'list',
  get_subject_comments: 'tools',
  get_user_collections: 'list',
  resolve_age: 'search',
  get_subscriptions: 'list',
  manage_subscription: 'write',
  get_subscription_options: 'list',
  preview_subscription: 'tools',
  update_subscription_rule: 'write',
  check_subscription: 'write',
  get_downloads: 'list',
  manage_download: 'write',
  test_download_connection: 'tools'
} as const satisfies Record<string, ToolFamily>;

/** 本地业务工具名：只操作本机订阅、规则、下载器与 AGE */
export type LocalToolName =
  | 'get_subscriptions'
  | 'manage_subscription'
  | 'get_subscription_options'
  | 'preview_subscription'
  | 'update_subscription_rule'
  | 'check_subscription'
  | 'get_downloads'
  | 'manage_download'
  | 'test_download_connection';

/** 全部工具名 */
export type ToolName = keyof typeof TOOL_FAMILY;

/** 查询工具名（路由表第一层键） */
export type QueryToolName = Exclude<ToolName, LocalToolName>;
