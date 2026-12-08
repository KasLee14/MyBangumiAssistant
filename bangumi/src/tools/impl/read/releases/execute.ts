/**
 * search_releases 执行
 *
 * 职责：调用蜜柑搜索，把结果裁剪成契约载荷。
 * 边界：网络与解析在 utils/mikan；这里只裁剪与分页元信息。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import { buildPageMeta } from '../../../../utils/bangumi/index.js';
import { searchMikan } from '../../../../utils/mikan/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 番剧卡片最多返回数量 */
const MAX_BANGUMIS = 8;

export async function execute(
  _client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<ToolResultOf<'releases'>> {
  const result = await searchMikan(args.query, signal);
  const releases = result.releases.slice(0, args.limit);
  return {
    kind: 'releases',
    query: result.query,
    bangumis: result.bangumis.slice(0, MAX_BANGUMIS),
    releases,
    page: buildPageMeta({
      total: null,
      limit: args.limit,
      offset: 0,
      returnedCount: releases.length
    })
  };
}
