/**
 * search_subjects 执行
 *
 * 职责：补齐默认排序后交给作品搜索实现。
 * 边界：参数已由 schema 解析；上游分派在 search/execute。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { filterRecommendations } from '../collections/execute.js';
import { handleSearchSubjects } from '../search/execute.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 执行一次作品搜索。 */
export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<ToolResultOf<'subject_search'>> {
  const result = await handleSearchSubjects(
    client,
    { ...args, sort: args.sort ?? 'match' },
    signal
  );
  return args.exclude_collected
    ? filterRecommendations(client, result, args.subject_type, signal, deps)
    : result;
}
