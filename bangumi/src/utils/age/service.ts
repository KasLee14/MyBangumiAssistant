/**
 * AGE 解析服务
 *
 * 职责：串联搜索、保守匹配与详情解析，产出跨端结果。
 * 边界：不做持久化；每次调用独立，不写回 Bangumi 数据。
 */
import type { AgeCandidate, AgeResolveRequest, AgeResolveResult } from '@bgm/contract';

import { AgeError, createAgeClient, type AgePageClient } from './client.js';
import { effectiveTitle, pickAutoCandidate } from './matcher.js';
import { ageDetailUrl, ageSearchUrl, parseAgeDetailPage, parseAgeSearchPage } from './parser.js';

/** 错误类别对应的简短反馈 */
const UNAVAILABLE_MESSAGE: Record<AgeError['kind'], string> = {
  timeout: '请求 AGE 超时，请稍后重试。',
  blocked: 'AGE 暂时拒绝访问或需要验证，请稍后在浏览器打开。',
  network: '无法连接 AGE，请检查网络或代理。',
  parse: 'AGE 页面无法解析，可能需要更新匹配规则。'
};

/** 把抓取异常转成用户可见的失败结果 */
function unavailableOf(error: unknown): AgeResolveResult {
  if (error instanceof AgeError) {
    return { state: 'unavailable', reason: error.kind, message: UNAVAILABLE_MESSAGE[error.kind] };
  }
  return { state: 'unavailable', reason: 'network', message: UNAVAILABLE_MESSAGE.network };
}

/** 合法的 AGE 条目 ID */
function validAgeId(ageId: string): boolean {
  return /^\d{1,12}$/.test(ageId);
}

/** 带可替换页面客户端的解析服务 */
export class AgeService {
  private readonly client: AgePageClient;

  constructor(options: { client?: AgePageClient } = {}) {
    this.client = options.client ?? createAgeClient();
  }

  /** 按请求意图执行自动匹配、手动搜索或选中解析 */
  async resolve(request: AgeResolveRequest, signal?: AbortSignal): Promise<AgeResolveResult> {
    if (request.mode === 'auto') {
      const keyword = effectiveTitle(request.nameCn, request.name);
      if (keyword === '') return { state: 'not_found', keyword: '' };
      const searched = await this.search(keyword, signal);
      if (searched.state !== 'candidates') return searched;
      const picked = pickAutoCandidate(searched.items, keyword, request.year);
      if (picked === null) return searched;
      return await this.resolveDetail(picked.ageId, picked.title, signal);
    }
    if (request.mode === 'search') {
      const keyword = request.keyword.trim();
      if (keyword === '') return { state: 'not_found', keyword: '' };
      return await this.search(keyword, signal);
    }
    if (!validAgeId(request.ageId)) {
      return {
        state: 'unavailable',
        reason: 'parse',
        message: 'AGE 条目 ID 不合法。'
      };
    }
    return await this.resolveDetail(request.ageId, `AGE ${request.ageId}`, signal);
  }

  /** 搜索并返回候选或明确空结果 */
  private async search(keyword: string, signal?: AbortSignal): Promise<AgeResolveResult> {
    try {
      const html = await this.client.fetchPage(ageSearchUrl(keyword), {
        expect: { kind: 'search' },
        ...(signal === undefined ? {} : { signal })
      });
      const parsed = parseAgeSearchPage(html);
      if (!parsed.recognized) throw new AgeError('parse', 'AGE 搜索页结构无法识别。');
      if (parsed.items.length === 0) return { state: 'not_found', keyword };
      const items: AgeCandidate[] = parsed.items;
      return { state: 'candidates', keyword, items };
    } catch (error) {
      return unavailableOf(error);
    }
  }

  /** 解析已选中的条目；无法确认第一集时回退详情页 */
  private async resolveDetail(
    ageId: string,
    fallbackTitle: string,
    signal?: AbortSignal
  ): Promise<AgeResolveResult> {
    try {
      const html = await this.client.fetchPage(ageDetailUrl(ageId), {
        expect: { kind: 'detail', ageId },
        ...(signal === undefined ? {} : { signal })
      });
      const parsed = parseAgeDetailPage(html, ageId);
      if (!parsed.recognized) throw new AgeError('parse', 'AGE 详情页结构无法识别。');
      const title = parsed.title === '' ? fallbackTitle : parsed.title;
      if (parsed.playUrl !== null) {
        return { state: 'resolved', target: 'play', title, ageId, url: parsed.playUrl };
      }
      return {
        state: 'resolved',
        target: 'detail',
        title,
        ageId,
        url: ageDetailUrl(ageId)
      };
    } catch (error) {
      return unavailableOf(error);
    }
  }
}
