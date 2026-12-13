/**
 * 本人动画收藏
 *
 * 职责：读取本机账号的公开动画在看与想看，投影成主页视图。
 * 边界：只读公开收藏，不含凭据、写操作与私有条目。
 */
import type { MyCollectionItem, MyCollectionLane, MyCollectionsView } from '@bgm/contract';

import { asArray, asRecord, BangumiClient, truncateText } from '../bangumi/index.js';
import { readProfile } from './profile.js';

/** 每页条数，与上游上限一致 */
const PAGE_SIZE = 50;

/** 每种状态最多返回的条目数 */
const MAX_ITEMS = 300;

/** 翻页间隔，避免连续请求触发上游限流 */
const PAGE_GAP_MS = 150;

/** 从条目的首播日期取年份 */
function yearOf(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})/.exec(value.trim());
  return match?.[1] === undefined ? null : Number(match[1]);
}

/** 封面尺寸下限：海报卡片在 2 倍屏要 400 像素宽，small 只有 200 */
const COVER_KEYS = ['common', 'medium', 'large', 'small'] as const;

/** 从 images 里挑一张够卡片显示的封面 */
function coverOf(images: Record<string, unknown>): string | null {
  for (const key of COVER_KEYS) {
    const value = images[key];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

/** 一条收藏的字段投影 */
function itemOf(row: Record<string, unknown>): MyCollectionItem {
  const subject = asRecord(row.subject);
  const images = asRecord(subject.images);
  const subjectId =
    typeof row.subject_id === 'number'
      ? row.subject_id
      : typeof subject.id === 'number'
        ? subject.id
        : 0;
  return {
    subjectId,
    name: typeof subject.name === 'string' ? subject.name : '',
    nameCn: typeof subject.name_cn === 'string' ? subject.name_cn : '',
    image: coverOf(images),
    year: yearOf(subject.date),
    score: typeof subject.score === 'number' ? subject.score : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    comment: truncateText(row.comment, 80).text || null
  };
}

/** 拉取一种收藏状态；按 50 条一页翻到总数上限 */
async function readLane(
  client: BangumiClient,
  username: string,
  type: 1 | 3
): Promise<MyCollectionLane> {
  const items: MyCollectionItem[] = [];
  let total: number | null = null;
  let offset = 0;
  for (;;) {
    const raw = asRecord(
      await client.v0(`/v0/users/${encodeURIComponent(username)}/collections`, {
        query: { subject_type: 2, type, limit: PAGE_SIZE, offset }
      })
    );
    if (typeof raw.total === 'number') total = raw.total;
    const page = asArray(raw.data).map(entry => itemOf(asRecord(entry)));
    items.push(...page);
    if (page.length === 0 || items.length >= MAX_ITEMS || (total !== null && items.length >= total))
      break;
    offset += page.length;
    await new Promise(resolve => setTimeout(resolve, PAGE_GAP_MS));
  }
  return { total, items: items.slice(0, MAX_ITEMS) };
}

/** 读昵称与头像；用户资料失败不影响收藏读取 */
async function readIdentity(
  client: BangumiClient,
  username: string
): Promise<{ nickname: string | null; avatar: string | null }> {
  try {
    const raw = asRecord(await client.v0(`/v0/users/${encodeURIComponent(username)}`));
    const avatar = asRecord(raw.avatar);
    const nickname = typeof raw.nickname === 'string' && raw.nickname !== '' ? raw.nickname : null;
    const image =
      typeof avatar.large === 'string'
        ? avatar.large
        : typeof avatar.medium === 'string'
          ? avatar.medium
          : null;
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
    return {
      username: null,
      nickname: null,
      avatar: null,
      doing: empty,
      wish: empty,
      fetchedAt: Date.now()
    };
  }
  const client = new BangumiClient({ maxConcurrency: 3 });
  try {
    const [doing, wish, identity] = await Promise.all([
      readLane(client, username, 3),
      readLane(client, username, 1),
      readIdentity(client, username)
    ]);
    return {
      username,
      nickname: identity.nickname,
      avatar: identity.avatar,
      doing,
      wish,
      fetchedAt: Date.now()
    };
  } finally {
    await client.close();
  }
}
