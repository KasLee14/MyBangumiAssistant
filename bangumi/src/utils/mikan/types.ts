/**
 * 蜜柑搜索类型
 *
 * 职责：一次搜索的番剧卡片与资源行，搜索工具与解析器共用。
 * 边界：只放类型；字段投影在 parse.ts。
 */

/** 一个番剧卡片：站内条目 */
export interface MikanBangumi {
  readonly id: string;
  readonly title: string;
  readonly coverUrl: string;
  readonly hasUpdate: boolean;
}

/** 一条资源行：标题、字幕组与页面链接 */
export interface MikanRelease {
  readonly id: string;
  readonly title: string;
  readonly subgroup: string;
  readonly size: string;
  readonly pubDate: string;
  readonly torrentUrl: string;
  readonly episodeUrl: string;
}

/** 一次搜索的结果 */
export interface MikanSearchResult {
  readonly query: string;
  readonly bangumis: readonly MikanBangumi[];
  readonly releases: readonly MikanRelease[];
}
