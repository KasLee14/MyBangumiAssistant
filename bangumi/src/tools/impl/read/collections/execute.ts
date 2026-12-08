/**
 * get_user_collections 执行
 *
 * 职责：校验用户名后读公开收藏并投影成分页载荷。
 * 边界：参数已由 schema 解析；仅匿名公开数据，不碰私有收藏。
 */
import type * as z from 'zod';

import type { ToolResultOf, UserCollection } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import {
  asArray,
  asRecord,
  BangumiError,
  buildPageMeta,
  COLLECTION_TYPE_LABELS,
  formatSubjectSummary,
  truncateText
} from '../../../../utils/bangumi/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<ToolResultOf<'user_collections'>> {
  const username = args.username.trim();
  if (!username) {
    throw new BangumiError('INVALID_INPUT', 'username 不能为空。', {
      hint: '请提供具体的 Bangumi 公开用户名（字母、数字或下划线）或数字 UID。'
    });
  }
  if (username === '-') {
    throw new BangumiError(
      'INVALID_INPUT',
      '当前服务为匿名公开模式，不支持 username="-"（当前登录账户缩写）。',
      { hint: '请直接提供具体的 Bangumi 公开用户名或数字 UID。' }
    );
  }
  if (!/^[A-Za-z0-9_]+$/.test(username)) {
    throw new BangumiError('INVALID_INPUT', `无效的 Bangumi 用户名 "${username}"。`, {
      hint: 'Bangumi 用户名仅由英文字母、数字或下划线组成，也可直接传数字 UID。'
    });
  }

  const raw = asRecord(
    await client.v0(`/v0/users/${encodeURIComponent(username)}/collections`, {
      query: {
        subject_type: args.subject_type,
        type: args.collection_type,
        limit: args.limit,
        offset: args.offset
      },
      signal
    })
  );

  const data = asArray(raw.data).map(entry => {
    const row = asRecord(entry);
    const status = typeof row.type === 'number' ? row.type : null;
    const rating = typeof row.rate === 'number' ? row.rate : null;
    const tags = asArray(row.tags).filter((t): t is string => typeof t === 'string');
    const comment = truncateText(row.comment, 300).text;
    const subjectRaw = asRecord(row.subject);
    const subject: UserCollection['subject'] =
      Object.keys(subjectRaw).length > 0
        ? formatSubjectSummary(subjectRaw)
        : {
            id: typeof row.subject_id === 'number' ? row.subject_id : null,
            url:
              typeof row.subject_id === 'number' ? `https://bgm.tv/subject/${row.subject_id}` : null
          };

    return {
      subjectId: typeof row.subject_id === 'number' ? row.subject_id : (subject.id ?? null),
      subject,
      collectionStatus: status,
      collectionStatusLabel: status !== null ? (COLLECTION_TYPE_LABELS[status] ?? null) : null,
      personalRating: rating,
      ...(tags.length > 0 ? { personalTags: tags } : {}),
      ...(comment ? { comment } : {}),
      epStatus: typeof row.ep_status === 'number' ? row.ep_status : null,
      volStatus: typeof row.vol_status === 'number' ? row.vol_status : null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null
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
      totalKind: total !== null ? 'exact' : 'unknown'
    })
  };
}
