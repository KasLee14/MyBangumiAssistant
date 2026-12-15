/**
 * browse_subjects 执行
 *
 * 职责：补齐默认排序与偏移后交给分类浏览实现。
 * 边界：参数已由 schema 解析；上游分派在 browse/execute。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { handleBrowseSubjects } from '../browse/execute.js';
import { filterRecommendations } from '../collections/execute.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 执行一次分类浏览。 */
export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<ToolResultOf<'subject_browse'>> {
  const result = await handleBrowseSubjects(
    client,
    {
      subject_type: args.subject_type,
      cat: args.cat,
      series: args.series,
      platform: args.platform,
      sort: args.sort ?? 'rank',
      year: args.year,
      month: args.month,
      limit: args.limit,
      offset: args.offset ?? 0
    },
    signal
  );
  return args.exclude_collected
    ? filterRecommendations(client, result, args.subject_type, signal, deps)
    : result;
}
