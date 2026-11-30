/**
 * get_subject_comments 工具
 *
 * 职责：读作品公开吐槽/短评；契约、分页与分派都在这里。
 * 边界：BBCode 清洗与字段投影在 utils/bangumi。
 */
import type { JsonRecord, BangumiClient } from '../../../utils/bangumi/index.js';
import { asArray, asRecord, buildPageMeta, formatSubjectComment } from '../../../utils/bangumi/index.js';
import * as z from 'zod';
import { defineTool } from '../../lib/contract.js';

const schema = {
  subject_id: z.number().int().min(1).describe('Bangumi 作品 ID'),
  limit: z.number().int().min(1).max(20).default(10).describe('每页返回条数（1-20，默认 10）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
  max_comment_chars: z.number().int().min(50).max(2000).default(400).describe('单条吐槽最大字符数，默认 400'),
} as const;

export const commentsTool = defineTool({
  name: 'get_subject_comments',
  description: '获取 Bangumi 作品的公开用户吐槽/短评（来自 next.bgm.tv/p1 社区接口，已清洗 BBCode，用于了解大众评价与口碑）。',
  presentation: { title: '读取评论', family: 'tools', summaryKeys: ['subject_id'] },
  input: schema,
  async execute(client, args, signal) {
    return handleGetSubjectComments(client, args, signal);
  },
});

export async function handleGetSubjectComments(
  client: BangumiClient,
  args: { subject_id: number; limit: number; offset: number; max_comment_chars: number },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = asRecord(
    await client.p1(`/p1/subjects/${args.subject_id}/comments`, {
      query: { limit: args.limit, offset: args.offset },
      signal,
    }),
  );
  const data = asArray(raw.data).map((item) =>
    formatSubjectComment(item, args.subject_id, args.max_comment_chars),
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
      totalKind: total !== null ? 'exact' : 'unknown',
    }),
  };
}
