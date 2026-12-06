/**
 * AniBT 资源类型
 *
 * 职责：单番剧字幕组接口的应答形状。
 * 边界：只放类型；字段映射在 web/subscriptions.ts。
 */

/** 一条资源 */
export interface AnibtRelease {
  readonly releaseId: string;
  readonly title: string;
  readonly size: number | null;
  readonly magnet: string | null;
  readonly episodeKey: string | null;
  readonly resolution: string | null;
  readonly subtitle: string | null;
  readonly publishedAt: number | null;
}

/** 一个字幕组 */
export interface AnibtGroup {
  readonly slug: string;
  readonly name: string;
  readonly items: readonly AnibtRelease[];
}

/** 一次查询的结果：正常、已收录无发布、未收录 */
export type AnibtResources =
  | { readonly state: 'ok'; readonly groups: readonly AnibtGroup[] }
  | { readonly state: 'no_resources'; readonly groups: readonly [] }
  | { readonly state: 'not_found'; readonly groups: readonly [] };
