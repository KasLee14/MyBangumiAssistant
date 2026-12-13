/**
 * AniBT 只读数据域
 *
 * 职责：导出按 bgmId 查询资源的能力。
 * 边界：不含订阅存储；订阅在 web/subscriptions.ts。
 */
export { fetchAnimeResources, fetchTorrent } from './client.js';
export { normalizeEpisodeNumber, seriesMapOf } from './series.js';
export type { AnibtGroup, AnibtRelease, AnibtResources, AnibtSeriesRange } from './types.js';
