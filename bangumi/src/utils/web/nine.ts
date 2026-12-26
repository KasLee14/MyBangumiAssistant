/**
 * 作品填表公开检索
 *
 * 职责：按页检索动画或漫画并为本地画布提供同源封面。
 * 边界：仅使用公开搜索和指定图床的作品封面。
 */
import { fetch } from 'undici';

import type { NinePage, NineWork, WorkMedium } from '@bgm/contract';

import { asArray, asRecord, BangumiClient, formatSubjectSummary } from '../bangumi/index.js';
import { AppError } from '../error/index.js';
import { AutoProxyManager } from '../proxy/index.js';
import { integerValue, objectValue, textValue } from './http-input.js';

const PAGE_SIZE = 12;
const MAX_BYTES = 4 * 1024 * 1024;
const COVER =
  /^https:\/\/lain\.bgm\.tv\/r\/400\/pic\/cover\/[lcms]\/[a-f0-9]{2}\/[a-f0-9]{2}\/\d+(?:_[\w-]+)?\.(?:jpg|jpeg|png|webp)$/i;

export function workPage(raw: unknown, offset: number, medium: WorkMedium): NinePage {
  const result = asRecord(raw);
  const rows = asArray(result.data);
  const items: NineWork[] = [];
  for (const row of rows) {
    if (asRecord(row).nsfw === true) continue;
    const subject = formatSubjectSummary(row);
    if (!subject.id || subject.type !== (medium === 'manga' ? 1 : 2)) continue;
    if (medium === 'manga' && asRecord(row).platform !== '漫画') continue;
    items.push({
      id: subject.id,
      name: subject.nameCn || subject.name,
      original: subject.name,
      date: subject.date ?? '',
      image: subject.image && COVER.test(subject.image) ? subject.image : ''
    });
  }
  const total = typeof result.total === 'number' ? result.total : null;
  return {
    items,
    total,
    pageSize: PAGE_SIZE,
    hasMore:
      offset + PAGE_SIZE <= 10000 &&
      rows.length > 0 &&
      (total === null ? rows.length === PAGE_SIZE : offset + PAGE_SIZE < total)
  };
}

export async function searchWorks(body: unknown, signal: AbortSignal): Promise<NinePage> {
  const input = objectValue(body, '选片参数');
  const medium = input.medium === undefined ? 'anime' : input.medium;
  if (medium !== 'anime' && medium !== 'manga')
    throw new AppError('INVALID_INPUT', '无效的作品类别。');
  const keyword = textValue(input.keyword, '作品名', 100).trim();
  const offset =
    (integerValue(input.page, '页码', 1, Math.floor(10000 / PAGE_SIZE) + 1) - 1) * PAGE_SIZE;
  const client = new BangumiClient();
  try {
    const raw = await client.v0('/v0/search/subjects', {
      method: 'POST',
      query: { limit: PAGE_SIZE, offset },
      body: {
        keyword,
        sort: 'match',
        filter:
          medium === 'manga'
            ? { type: [1], tag: ['漫画'], nsfw: false }
            : { type: [2], nsfw: false }
      },
      signal
    });
    return workPage(raw, offset, medium);
  } catch {
    throw new AppError('SEARCH_FAILED', 'Bangumi 搜索失败，请稍后重试。');
  } finally {
    await client.close();
  }
}

export async function readWorkCover(body: unknown, signal: AbortSignal): Promise<string> {
  const image = textValue(objectValue(body, '封面参数').image, '封面', 300);
  if (!COVER.test(image)) throw new AppError('INVALID_INPUT', '无效的作品封面。');
  const proxy = new AutoProxyManager();
  try {
    const { dispatcher } = await proxy.getDispatcher(image);
    const response = await fetch(image, {
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      ...(dispatcher ? { dispatcher } : {})
    });
    const mime = response.headers.get('content-type')?.split(';')[0];
    if (!response.ok || !mime || !/^image\/(jpeg|png|webp)$/.test(mime) || !response.body) {
      await response.body?.cancel();
      throw new Error('封面不可用');
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      if (!(chunk instanceof Uint8Array)) throw new Error('无效的封面内容');
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw new Error('封面过大');
      chunks.push(chunk);
    }
    return 'data:' + mime + ';base64,' + Buffer.concat(chunks).toString('base64');
  } catch {
    throw new AppError('COVER_FAILED', '封面读取失败，请重试或更换作品。');
  } finally {
    await proxy.close();
  }
}
