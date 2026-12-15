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

/** 系列编号与单季集数的对照 */
export interface AnibtSeriesRange {
  /** 系列起始编号 */
  seriesFrom: number;
  /** 系列结束编号 */
  seriesTo: number;
  /** 对应的本季第 1 集编号 */
  episodeFrom: number;
}

/** 一次查询的结果：正常、已收录无发布、未收录 */
export type AnibtResources =
  | {
      readonly state: 'ok';
      readonly groups: readonly AnibtGroup[];
      readonly seriesNumberMap?: readonly AnibtSeriesRange[];
    }
  | { readonly state: 'no_resources'; readonly groups: readonly [] }
  | { readonly state: 'not_found'; readonly groups: readonly [] };
