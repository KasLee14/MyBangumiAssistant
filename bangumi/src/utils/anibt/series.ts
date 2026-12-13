/**
 * 系列集数换算
 *
 * 职责：把本季集数换成系列编号，供跨字幕组去重与范围筛选。
 * 边界：只做纯计算；解析在 client.ts。
 */
import type { AnibtResources, AnibtSeriesRange } from './types.js';

/** 取番剧的系列编号对照；没有时返回空数组 */
export function seriesMapOf(resources: AnibtResources): readonly AnibtSeriesRange[] {
  return resources.state === 'ok' ? (resources.seriesNumberMap ?? []) : [];
}

/**
 * 把一个集数换算成系列编号。
 *
 * 已经落在 seriesFrom–seriesTo 的按绝对集数处理；否则按本季集数换算。
 * 没有对照时原样返回。
 */
export function normalizeEpisodeNumber(raw: number, ranges: readonly AnibtSeriesRange[]): number {
  for (const range of ranges) {
    if (raw >= range.seriesFrom && raw <= range.seriesTo) return raw;
  }
  for (const range of ranges) {
    const span = range.seriesTo - range.seriesFrom + 1;
    if (raw >= range.episodeFrom && raw < range.episodeFrom + span) {
      return range.seriesFrom + (raw - range.episodeFrom);
    }
  }
  return raw;
}
