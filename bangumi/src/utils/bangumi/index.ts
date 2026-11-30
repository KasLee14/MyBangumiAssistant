/**
 * Bangumi 数据域
 *
 * 位置：只读 Bangumi 查询的底层实现：客户端、代理、错误、归一原语与实体投影。
 * 边界：不感知 Pi、Web、会话与工具面；工具声明与上游调用在 src/tools。
 */
export { BangumiClient, BGM_V0_ORIGIN, BGM_P1_ORIGIN } from './client.js';
export { BangumiError, toErrorPayload } from './errors.js';
export type { BangumiErrorCode } from './errors.js';
export type { JsonRecord, PageMeta } from './records.js';
export {
  asArray,
  asNumber,
  asRecord,
  asString,
  buildPageMeta,
  cleanBbcode,
  normalizeInfobox,
  truncateText,
  unixSecondsToIso,
  CHARACTER_TYPE_LABELS,
  COLLECTION_TYPE_LABELS,
  EPISODE_TYPE_LABELS,
  PERSON_TYPE_LABELS,
  SUBJECT_TYPE_LABELS,
} from './records.js';
export {
  formatCharacterDetails,
  formatCharacterSummary,
  formatEpisode,
  formatPersonDetails,
  formatPersonSummary,
  formatSubjectComment,
  formatSubjectDetails,
  formatSubjectSummary,
  imageUrlOf,
} from './entities.js';
