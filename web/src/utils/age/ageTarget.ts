/**
 * AGE 外跳地址校验
 *
 * 职责：在前端打开前复核 HTTPS、来源、路径与当前条目 ID。
 * 边界：只做纯校验与链接拼装，不发起请求。
 */
import { AGE_SITE_ORIGIN } from '@bgm/contract';

/** 目标是否为允许的 AGE 播放页或详情页 */
export function isAgeTargetUrl(url: string, ageId: string, target: 'play' | 'detail'): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' || parsed.origin !== AGE_SITE_ORIGIN) return false;
  if (parsed.username !== '' || parsed.password !== '') return false;
  if (!/^\d{1,12}$/.test(ageId)) return false;
  if (target === 'detail') {
    return parsed.pathname === `/detail/${ageId}` || parsed.pathname === `/detail/${ageId}/`;
  }
  const matched = /^\/play\/(\d{1,12})\/[^/]+\/[^/]+\/?$/.exec(parsed.pathname);
  return matched !== null && matched[1] === ageId;
}

/** 在 AGE 搜索页打开当前关键词 */
export function ageSearchLink(keyword: string): string {
  const url = new URL('/search', AGE_SITE_ORIGIN);
  url.searchParams.set('query', keyword.trim());
  return url.href;
}
