import { AppError } from '../../../../support/errors.js';
import { obj, positive, type ObjectValue } from '../../../contract/value.js';
import { normalizeSubject } from '../../../contract/read/account-read.js';
import { episodeCollectionStatus } from '../../../contract/resource/resource-output.js';
import { subjectSummary } from '../../../contract/subject/subject-output.js';

/**
 * 上游响应规范化
 *
 * 职责：把 v0 / p1 两套字段命名与省略习惯收敛成宿主固定 DTO（作品、章节、收藏、目录、目录作品关系）。
 * 边界：只按来源已取得的字段做映射与缺失判定，不补造值、不发请求、不决定权限；账号与 NSFW 校验仍在服务与边界层。
 */

export function ratedSubject(value: unknown): ObjectValue {
  const item = obj(value);
  const total = item.rating && typeof item.rating === 'object' ? obj(item.rating).total : undefined;
  if (total !== undefined && total !== null && (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0)) throw new AppError('INVALID_RESPONSE', '评分人数必须是非负整数或未知。');
  return { ...item, ratingCount: typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : null };
}

export function canonicalSubject(value: unknown): ObjectValue {
  const item = ratedSubject(normalizeSubject(value));
  return { ...item, id: positive(item.id), name_cn: item.name_cn ?? item.nameCN ?? '', date: item.date ?? (item.airtime && obj(item.airtime).date), total_episodes: item.total_episodes ?? item.eps };
}

export function canonicalEpisode(value: unknown): ObjectValue {
  const item = obj(value); const checkedStatus = episodeCollectionStatus(item); const collection = item.collection == null ? {} : obj(item.collection);
  const id = positive(item.id); const owner = positive(item.subject_id ?? item.subjectID);
  const status = checkedStatus;
  if (!Number.isInteger(status) || ![0, 1, 2, 3].includes(Number(status))) throw new AppError('INVALID_RESPONSE', '章节收藏状态不合法。');
  return { ...item, id, subject_id: owner, name_cn: item.name_cn ?? item.nameCN ?? '', collection: { ...collection, type: status } };
}

export function canonicalCollection(value: unknown): ObjectValue {
  const item = obj(value); const interest = obj(item.interest, '个人收藏'); const subject = subjectSummary(canonicalSubject(item));
  if (typeof interest.type !== 'number' || ![1, 2, 3, 4, 5].includes(interest.type)) throw new AppError('INVALID_RESPONSE', '个人收藏状态无效。');
  return {
    subject, subject_id: subject.id, type: interest.type, rate: interest.rate, comment: interest.comment, tags: interest.tags,
    private: interest.private, ep_status: interest.epStatus ?? interest.ep_status, vol_status: interest.volStatus ?? interest.vol_status,
    updated_at: typeof (interest.updatedAt ?? interest.updated_at) === 'number' ? new Date(Number(interest.updatedAt ?? interest.updated_at) * 1000).toISOString() : interest.updatedAt ?? interest.updated_at
  };
}

/** 仅固定、已认证的作品详情可用省略 interest 表示未收藏；残缺作品不能取得空基线。 */
export function checkedUncollectedSubject(item: ObjectValue): void {
  const record = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (![1, 2, 3, 4, 6].includes(Number(item.type)) || typeof item.type !== 'number'
    || ['name', 'nameCN', 'summary', 'info'].some(key => typeof item[key] !== 'string') || !String(item.name).trim()
    || ['eps', 'volumes', 'redirect', 'seriesEntry'].some(key => !Number.isSafeInteger(item[key]) || Number(item[key]) < 0)
    || ['locked', 'nsfw', 'series'].some(key => typeof item[key] !== 'boolean')
    || ['airtime', 'collection', 'platform', 'rating'].some(key => !record(item[key]))
    || ['infobox', 'metaTags', 'tags'].some(key => !Array.isArray(item[key]))) {
    throw new AppError('INCOMPLETE_COLLECTION', '目标作品快照不完整，无法核实未收藏状态。');
  }
}

export function canonicalIndex(value: unknown): ObjectValue {
  const item = obj(value); const user = item.user == null ? undefined : obj(item.user);
  return { ...item, id: positive(item.id), ownerId: item.ownerId ?? item.uid ?? user?.id, title: item.title, description: item.description ?? item.desc, private: item.private };
}

export function canonicalRelated(value: unknown): ObjectValue {
  const item = obj(value); const subject = item.subject == null ? undefined : obj(item.subject);
  return { ...item, subject_id: item.subject_id ?? item.sid ?? subject?.id, comment: item.comment, order: item.order };
}
