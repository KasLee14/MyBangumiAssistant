/**
 * AGE 在线播放域出口
 *
 * 职责：对外提供页面抓取、解析、匹配与解析服务。
 * 边界：不依赖下载、订阅或会话；只读第三方站点。
 */
export {
  AgeError,
  createAgeClient,
  type AgeErrorKind,
  type AgeFetchImpl,
  type AgeFetchOptions,
  type AgePageClient,
  type AgePageExpect
} from './client.js';
export {
  effectiveTitle,
  normalizeTitle,
  pickAutoCandidate,
  sameTitle,
  titleKey
} from './matcher.js';
export {
  AGE_ORIGIN,
  ageDetailUrl,
  ageSearchUrl,
  ageUrlOf,
  detailIdOf,
  isVerificationHtml,
  parseAgeDetailPage,
  parseAgeSearchPage,
  playUrlOf,
  type AgeDetailParse,
  type AgeSearchParse
} from './parser.js';
export { AgeService } from './service.js';
