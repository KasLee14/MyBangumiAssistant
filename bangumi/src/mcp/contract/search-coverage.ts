/**
 * 搜索与浏览的可见范围契约
 *
 * 职责：定义一次全站查询的 NSFW 范围、实际可见性、总数性质与固定限制项，供权限上下文 schema 与查询编译共用。
 * 边界：纯类型与常量；不含网络、账户或上游判定，也不依赖任何 MCP 域。
 */

export type NsfwQueryMode = 'account' | 'exclude';

export interface QueryCoverage {
  requested: NsfwQueryMode;
  actual: 'account_visible' | 'sfw_only' | 'public_visible';
  nsfw: 'included' | 'excluded' | 'unknown';
  totalKind: 'estimated' | 'exact' | 'unknown';
  limitations: string[];
}

/** 固定限制项；远端只能从中选择，不能自造新的限制文案。 */
export const SEARCH_LIMITATIONS = ['p1_date_type_mismatch', 'p1_decimal_rating', 'p1_rating_count_missing',
  'p1_tag_literal_unsafe', 'p1_browse_nsfw_omitted', 'v0_anonymous_source', 'estimated_search_total',
  'public_revision_source', 'nsfw_permission_unknown', 'authorized_sfw_fallback'] as const;
