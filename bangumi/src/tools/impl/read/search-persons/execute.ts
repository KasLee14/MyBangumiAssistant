/**
 * search_persons 执行
 *
 * 职责：交给人物搜索实现。
 * 边界：参数已由 schema 解析；上游分派在 search/execute。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import { BangumiError, type BangumiClient } from '../../../../utils/bangumi/index.js';
import { handleSearchPersons } from '../search/execute.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 执行一次人物搜索；纯空白关键词在打上游之前就拒绝。 */
export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<ToolResultOf<'person_search'>> {
  const keyword = args.keyword.trim();
  if (keyword === '') throw new BangumiError('INVALID_INPUT', 'search_persons 需要非空 keyword。');
  return handleSearchPersons(
    client,
    { keyword, career: args.career, limit: args.limit, offset: args.offset },
    signal
  );
}
