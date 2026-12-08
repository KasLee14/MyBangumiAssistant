/**
 * get_subject_comments 执行
 *
 * 职责：读作品公开吐槽并投影成分页载荷。
 * 边界：参数已由 schema 解析；BBCode 清洗与字段投影在 utils/bangumi。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import {
  asArray,
  asRecord,
  buildPageMeta,
  formatSubjectComment
} from '../../../../utils/bangumi/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_comments'>> {
  const raw = asRecord(
    await client.p1(`/p1/subjects/${args.subject_id}/comments`, {
      query: { limit: args.limit, offset: args.offset },
      signal
    })
  );
  const data = asArray(raw.data).map(item =>
    formatSubjectComment(item, args.subject_id, args.max_comment_chars)
  );
  const total = typeof raw.total === 'number' ? raw.total : null;
  return {
    kind: 'subject_comments',
    source: 'next.bgm.tv/p1',
    subjectId: args.subject_id,
    data,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: data.length,
      totalKind: total !== null ? 'exact' : 'unknown'
    })
  };
}
