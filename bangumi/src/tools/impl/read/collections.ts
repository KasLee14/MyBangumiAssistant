/**
 * get_user_collections 工具
 *
 * 职责：读指定用户名的公开收藏；契约与分派都在这里。
 * 边界：仅匿名公开数据；私有收藏与账户凭据没有入口。
 */
import type { JsonRecord, BangumiClient } from '../../../utils/bangumi/index.js';
import { BangumiError, asArray, asRecord, truncateText, buildPageMeta, COLLECTION_TYPE_LABELS, formatSubjectSummary } from '../../../utils/bangumi/index.js';
import * as z from 'zod';
import { defineTool, SUBJECT_TYPE } from '../../lib/contract.js';

const schema = {
  username: z
    .string()
    .max(100)
    .describe('Bangumi 公开用户名（仅字母/数字/下划线）或数字 UID；匿名模式不支持 "-"'),
  subject_type: SUBJECT_TYPE.optional(),
  collection_type: z
    .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .optional()
    .describe('收藏状态：1=想看/读/听/玩, 2=看过/读/听/玩, 3=在看/读/听/玩, 4=搁置, 5=抛弃'),
  limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
} as const;

export const collectionsTool = defineTool({
  name: 'get_user_collections',
  description: '查询指定 Bangumi 用户名的公开作品收藏列表（无需登录，仅返回该用户公开可见的收藏）。',
  presentation: { title: '读取收藏', family: 'list', summaryKeys: ['username'] },
  input: schema,
  async execute(client, args, signal) {
    return handleGetUserCollections(client, args, signal);
  },
});

export async function handleGetUserCollections(
  client: BangumiClient,
  args: {
    username: string;
    subject_type?: 1 | 2 | 3 | 4 | 6 | undefined;
    collection_type?: 1 | 2 | 3 | 4 | 5 | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const username = args.username.trim();
  if (!username) {
    throw new BangumiError('INVALID_INPUT', 'username 不能为空。', {
      hint: '请提供具体的 Bangumi 公开用户名（字母、数字或下划线）或数字 UID。',
    });
  }
  if (username === '-') {
    throw new BangumiError(
      'INVALID_INPUT',
      '当前服务为匿名公开模式，不支持 username="-"（当前登录账户缩写）。',
      { hint: '请直接提供具体的 Bangumi 公开用户名或数字 UID。' },
    );
  }
  if (!/^[A-Za-z0-9_]+$/.test(username)) {
    throw new BangumiError('INVALID_INPUT', `无效的 Bangumi 用户名 "${username}"。`, {
      hint: 'Bangumi 用户名仅由英文字母、数字或下划线组成，也可直接传数字 UID。',
    });
  }

  const raw = asRecord(
    await client.v0(`/v0/users/${encodeURIComponent(username)}/collections`, {
      query: {
        subject_type: args.subject_type,
        type: args.collection_type,
        limit: args.limit,
        offset: args.offset,
      },
      signal,
    }),
  );

  const data = asArray(raw.data).map((entry) => {
    const row = asRecord(entry);
    const status = typeof row.type === 'number' ? row.type : null;
    const rating = typeof row.rate === 'number' ? row.rate : null;
    const tags = asArray(row.tags).filter((t): t is string => typeof t === 'string');
    const comment = truncateText(row.comment, 300).text;
    const subjectRaw = asRecord(row.subject);
    const subject =
      Object.keys(subjectRaw).length > 0
        ? formatSubjectSummary(subjectRaw)
        : {
            id: typeof row.subject_id === 'number' ? row.subject_id : null,
            url: typeof row.subject_id === 'number' ? `https://bgm.tv/subject/${row.subject_id}` : null,
          };

    return {
      subjectId: typeof row.subject_id === 'number' ? row.subject_id : subject.id ?? null,
      subject,
      collectionStatus: status,
      collectionStatusLabel: status !== null ? (COLLECTION_TYPE_LABELS[status] ?? null) : null,
      personalRating: rating,
      ...(tags.length > 0 ? { personalTags: tags } : {}),
      ...(comment ? { comment } : {}),
      epStatus: typeof row.ep_status === 'number' ? row.ep_status : null,
      volStatus: typeof row.vol_status === 'number' ? row.vol_status : null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    };
  });

  const total = typeof raw.total === 'number' ? raw.total : null;
  return {
    kind: 'user_collections',
    visibility: 'public',
    username,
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
