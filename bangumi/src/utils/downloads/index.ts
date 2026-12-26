/**
 * downloads 域出口
 *
 * 职责：交付订阅快照、规则匹配、记录、调度与下载服务。
 * 边界：不反向依赖 web；订阅存储由调用方注入。
 */
export {
  baseSubscriptionItem,
  configFromRule,
  normalizeDownloadConfig,
  normalizeDownloadRule,
  publicSubscription,
  releaseOf,
  RELEASE_LIMIT,
  snapshotOf,
  withSnapshot
} from './config.js';
export {
  episodeKeyOf,
  hashSetOf,
  infoHashOfMagnet,
  infoHashOfTorrent,
  normalizeInfoHash
} from './dedupe.js';
export {
  clearIgnored,
  ignoreRelease,
  ignoredIdsOf,
  readIgnored,
  type IgnoredRelease
} from './ignored.js';
export {
  flattenCandidates,
  inScope,
  matchesKeywords,
  matchesRule,
  optionsOf,
  parseEpisode,
  planDownloads,
  previewReleases,
  releaseViewOf,
  scopeLabel
} from './matcher.js';
export { readRecords, removeRecord, upsertRecord, writeRecords } from './records.js';
export { LocalLibrary } from './library.js';
export { DownloadScheduler } from './scheduler.js';
export { DownloadsService, type DownloadsServiceOptions } from './service.js';
export type {
  Baseline,
  CheckOutcome,
  DownloadCandidate,
  DownloadPlan,
  DownloadsDeps,
  PlanContext,
  QbFactory,
  QbGateway,
  SubscriptionStore
} from './types.js';
