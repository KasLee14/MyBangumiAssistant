/**
 * 本人动画收藏
 *
 * 职责：读取本机账号的公开动画在看与想看，投影成主页视图。
 * 边界：只读公开收藏，不含凭据、写操作与私有条目。
 */
import type { MyCollectionItem, MyCollectionLane, MyCollectionsView } from '@bgm/contract';
import { asArray, asRecord, BangumiClient, truncateText } from '../bangumi/index.js';
import { readProfile } from './profile.js';

/** 每种状态最多返回的条目数 */
const LANE_LIMIT = 20;

/** 拉取一种收藏状态 */
async function readLane(client: BangumiClient, username: string, type: 1 | 3): Promise<MyCollectionLane> {
  const raw = asRecord(await client.v0(`/v0/users/${encodeURIComponent(username)}/collections`, {
    query: { subject_type: 2, type, limit: LANE_LIMIT, offset: 0 },
  }));
  const items = asArray(raw.data).map((entry): MyCollectionItem => {
    const row = asRecord(entry);
    const subject = asRecord(row.subject);
    const images = asRecord(subject.images);
    const subjectId = typeof row.subject_id === 'number'
      ? row.subject_id
      : (typeof subject.id === 'number' ? subject.id : 0);
    return {
      subjectId,
      name: typeof subject.name === 'string' ? subject.name : '',
      nameCn: typeof subject.name_cn === 'string' ? subject.name_cn : '',
      image: typeof images.small === 'string' ? images.small : null,
      score: typeof subject.score === 'number' ? subject.score : null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
      comment: truncateText(row.comment, 80).text || null,
    };
  });
  return { total: typeof raw.total === 'number' ? raw.total : null, items };
}

/** 读昵称与头像；用户资料失败不影响收藏读取 */
async function readIdentity(client: BangumiClient, username: string): Promise<{ nickname: string | null; avatar: string | null }> {
  try {
    const raw = asRecord(await client.v0(`/v0/users/${encodeURIComponent(username)}`));
    const avatar = asRecord(raw.avatar);
    const nickname = typeof raw.nickname === 'string' && raw.nickname !== '' ? raw.nickname : null;
    const image = typeof avatar.large === 'string'
      ? avatar.large
      : (typeof avatar.medium === 'string' ? avatar.medium : null);
    return { nickname, avatar: image };
  } catch {
    return { nickname: null, avatar: null };
  }
}

/** 读本机账号的动画在看与想看 */
export async function readMyCollections(agentDir: string): Promise<MyCollectionsView> {
  const username = readProfile(agentDir);
  const empty: MyCollectionLane = { total: null, items: [] };
  if (username === null) {
    return { username: null, nickname: null, avatar: null, doing: empty, wish: empty, fetchedAt: Date.now() };
  }
  const client = new BangumiClient({ maxConcurrency: 3 });
  try {
    const [doing, wish, identity] = await Promise.all([
      readLane(client, username, 3),
      readLane(client, username, 1),
      readIdentity(client, username),
    ]);
    return {
      username,
      nickname: identity.nickname,
      avatar: identity.avatar,
      doing,
      wish,
      fetchedAt: Date.now(),
    };
  } finally {
    await client.close();
  }
}
