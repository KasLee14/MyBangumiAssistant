/**
 * 实体投影：上游 JSON → 工具载荷字段（跨工具共享）
 *
 * 职责：作品、人物、角色、章节与评论的字段裁剪，多个工具共用同一套口径。
 * 边界：不发 HTTP；只有单个工具使用的投影放在该工具文件里。
 */
import type {
  CharacterDetails,
  CharacterSummary,
  Episode,
  PersonDetails,
  PersonSummary,
  SubjectComment,
  SubjectDetails,
  SubjectSummary
} from '@bgm/contract';

import {
  asArray,
  asNumber,
  asRecord,
  asString,
  CHARACTER_TYPE_LABELS,
  cleanBbcode,
  COLLECTION_TYPE_LABELS,
  EPISODE_TYPE_LABELS,
  normalizeInfobox,
  PERSON_TYPE_LABELS,
  SUBJECT_TYPE_LABELS,
  truncateText,
  unixSecondsToIso
} from './records.js';

/** 图床缩放档：列表与详情统一取 400 宽 */
const IMAGE_SCALE = 400;

/** 把图床原图地址换成缩放地址 */
function scaleImage(url: string): string {
  const marker = 'lain.bgm.tv/pic/';
  const index = url.indexOf(marker);
  if (index < 0) return url;
  return `${url.slice(0, index)}lain.bgm.tv/r/${IMAGE_SCALE}/pic/${url.slice(index + marker.length)}`;
}

/** 取图床地址：兼容对象与字符串，转 https 并取 400 宽 */
export function imageUrlOf(rawImages: unknown): string | null {
  const direct = asString(rawImages);
  if (direct !== null) return scaleImage(direct.replace(/^http:\/\//i, 'https://'));
  const images = asRecord(rawImages);
  for (const key of ['large', 'common', 'medium', 'grid', 'small']) {
    const value = asString(images[key]);
    if (value !== null && value !== '') return scaleImage(value.replace(/^http:\/\//i, 'https://'));
  }
  return null;
}

/** 取用户头像：兼容对象与字符串，协议相对补 https，不套图床缩放 */
export function userAvatarOf(rawAvatar: unknown): string | null {
  const direct = asString(rawAvatar);
  const avatar = asRecord(rawAvatar);
  const candidate =
    direct ??
    ['large', 'medium', 'small'].map(key => asString(avatar[key])).find(value => value !== null) ??
    null;
  if (candidate === null) return null;
  if (candidate.startsWith('//')) return `https:${candidate}`;
  return candidate.replace(/^http:\/\//i, 'https://');
}

export function formatSubjectSummary(rawInput: unknown): SubjectSummary {
  const raw = asRecord(rawInput);
  const id = asNumber(raw.id);
  const type = asNumber(raw.type);
  const rating = asRecord(raw.rating);
  const image = imageUrlOf(raw.images) ?? imageUrlOf(raw.image);

  const score = asNumber(rating.score) ?? asNumber(raw.score);
  const rank = asNumber(rating.rank) ?? asNumber(raw.rank);
  const ratingCount = asNumber(rating.total);

  const rawTags = asArray(raw.tags);
  const tags = rawTags
    .slice(0, 12)
    .map(item => {
      if (typeof item === 'string') return item;
      return asString(asRecord(item).name);
    })
    .filter((item): item is string => item !== null);

  const metaTags = asArray(raw.meta_tags).filter(
    (item): item is string => typeof item === 'string'
  );
  const date = asString(raw.date) ?? asString(raw.air_date);

  const result: SubjectSummary = {
    id,
    type,
    typeLabel: type !== null ? (SUBJECT_TYPE_LABELS[type] ?? null) : null,
    name: asString(raw.name) ?? '',
    nameCn: asString(raw.name_cn),
    date,
    platform: asString(raw.platform),
    score: score !== null && score > 0 ? score : null,
    rank: rank !== null && rank > 0 ? rank : null,
    ratingCount,
    totalEpisodes: asNumber(raw.total_episodes) ?? asNumber(raw.eps),
    totalVolumes: asNumber(raw.volumes),
    ...(image !== null ? { image } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(metaTags.length > 0 ? { metaTags } : {}),
    url: id !== null ? `https://bgm.tv/subject/${id}` : null
  };

  if (typeof raw.relation === 'string' && raw.relation) {
    result.relation = raw.relation;
  }
  if (typeof raw.staff === 'string' && raw.staff) {
    result.staff = raw.staff;
  }

  return result;
}

export function formatSubjectDetails(
  rawInput: unknown,
  options: {
    includeSummary: boolean;
    includeInfobox: boolean;
    includeTagStats: boolean;
    includeRatingDistribution: boolean;
    maxSummaryChars?: number;
  }
): SubjectDetails {
  const raw = asRecord(rawInput);
  const base = formatSubjectSummary(raw);
  const rating = asRecord(raw.rating);
  const collection = asRecord(raw.collection);

  const result: SubjectDetails = {
    ...base,
    series: typeof raw.series === 'boolean' ? raw.series : null,
    nsfw: typeof raw.nsfw === 'boolean' ? raw.nsfw : null,
    collectionStats:
      Object.keys(collection).length > 0
        ? {
            wish: asNumber(collection.wish),
            collect: asNumber(collection.collect),
            doing: asNumber(collection.doing),
            onHold: asNumber(collection.on_hold),
            dropped: asNumber(collection.dropped)
          }
        : null
  };

  if (options.includeSummary) {
    const cut = truncateText(raw.summary, options.maxSummaryChars ?? 1500);
    result.summary = cut.text;
    if (cut.truncated) {
      result.summaryTruncated = true;
      if (cut.totalChars !== undefined) result.summaryTotalChars = cut.totalChars;
    }
  }

  if (options.includeInfobox) {
    const box = normalizeInfobox(raw.infobox);
    result.infobox = box.items;
    if (box.truncated) result.infoboxTruncated = true;
  }

  if (options.includeTagStats) {
    result.tagStats = asArray(raw.tags)
      .slice(0, 30)
      .map(item => {
        const t = asRecord(item);
        return {
          name: asString(t.name) ?? '',
          count: asNumber(t.count)
        };
      })
      .filter(t => t.name.length > 0);
  }

  if (options.includeRatingDistribution) {
    const count = asRecord(rating.count);
    const distribution: Record<string, number> = {};
    for (const [key, value] of Object.entries(count)) {
      const num = asNumber(value);
      if (num !== null) distribution[key] = num;
    }
    result.ratingDistribution = Object.keys(distribution).length > 0 ? distribution : null;
  }

  return result;
}

export function formatEpisode(
  rawInput: unknown,
  options?: { includeDescription?: boolean; maxDescChars?: number }
): Episode {
  const raw = asRecord(rawInput);
  const id = asNumber(raw.id);
  const episodeType = asNumber(raw.type);
  const result: Episode = {
    id,
    subjectId: asNumber(raw.subject_id),
    episodeType,
    episodeTypeLabel: episodeType !== null ? (EPISODE_TYPE_LABELS[episodeType] ?? null) : null,
    sort: asNumber(raw.sort),
    ep: asNumber(raw.ep),
    name: asString(raw.name) ?? '',
    nameCn: asString(raw.name_cn),
    airDate: asString(raw.airdate),
    duration: asString(raw.duration),
    durationSeconds: asNumber(raw.duration_seconds),
    disc: asNumber(raw.disc),
    commentCount: asNumber(raw.comment),
    url: id !== null ? `https://bgm.tv/ep/${id}` : null
  };

  if (options?.includeDescription) {
    const cut = truncateText(raw.desc, options.maxDescChars ?? 1500);
    result.description = cut.text;
    if (cut.truncated) {
      result.descriptionTruncated = true;
      if (cut.totalChars !== undefined) result.descriptionTotalChars = cut.totalChars;
    }
  }

  return result;
}

export function formatPersonSummary(rawInput: unknown): PersonSummary {
  const raw = asRecord(rawInput);
  const id = asNumber(raw.id);
  const type = asNumber(raw.type);
  const career = asArray(raw.career).filter((c): c is string => typeof c === 'string');
  const image = imageUrlOf(raw.images) ?? imageUrlOf(raw.image);
  return {
    id,
    name: asString(raw.name) ?? '',
    type,
    typeLabel: type !== null ? (PERSON_TYPE_LABELS[type] ?? null) : null,
    ...(career.length > 0 ? { career } : {}),
    ...(typeof raw.relation === 'string' && raw.relation ? { relation: raw.relation } : {}),
    ...(image !== null ? { image } : {}),
    url: id !== null ? `https://bgm.tv/person/${id}` : null
  };
}

export function formatPersonDetails(
  rawInput: unknown,
  options: { includeSummary: boolean; includeInfobox: boolean; maxSummaryChars?: number }
): PersonDetails {
  const raw = asRecord(rawInput);
  const stat = asRecord(raw.stat);
  const result: PersonDetails = {
    ...formatPersonSummary(raw),
    bio: {
      gender: asString(raw.gender),
      bloodType: asNumber(raw.blood_type),
      birthYear: asNumber(raw.birth_year),
      birthMonth: asNumber(raw.birth_mon),
      birthDay: asNumber(raw.birth_day)
    },
    stats:
      Object.keys(stat).length > 0
        ? { comments: asNumber(stat.comments), collects: asNumber(stat.collects) }
        : null
  };

  if (options.includeSummary) {
    const cut = truncateText(raw.summary, options.maxSummaryChars ?? 1500);
    result.summary = cut.text;
    if (cut.truncated) {
      result.summaryTruncated = true;
      if (cut.totalChars !== undefined) result.summaryTotalChars = cut.totalChars;
    }
  }

  if (options.includeInfobox) {
    const box = normalizeInfobox(raw.infobox);
    result.infobox = box.items;
    if (box.truncated) result.infoboxTruncated = true;
  }

  return result;
}

export function formatCharacterSummary(rawInput: unknown): CharacterSummary {
  const raw = asRecord(rawInput);
  const id = asNumber(raw.id);
  const type = asNumber(raw.type);
  const image = imageUrlOf(raw.images) ?? imageUrlOf(raw.image);
  return {
    id,
    name: asString(raw.name) ?? '',
    type,
    typeLabel: type !== null ? (CHARACTER_TYPE_LABELS[type] ?? null) : null,
    ...(typeof raw.relation === 'string' && raw.relation ? { relation: raw.relation } : {}),
    ...(image !== null ? { image } : {}),
    url: id !== null ? `https://bgm.tv/character/${id}` : null
  };
}

export function formatCharacterDetails(
  rawInput: unknown,
  options: { includeSummary: boolean; includeInfobox: boolean; maxSummaryChars?: number }
): CharacterDetails {
  const raw = asRecord(rawInput);
  const stat = asRecord(raw.stat);
  const result: CharacterDetails = {
    ...formatCharacterSummary(raw),
    bio: {
      gender: asString(raw.gender),
      bloodType: asNumber(raw.blood_type),
      birthYear: asNumber(raw.birth_year),
      birthMonth: asNumber(raw.birth_mon),
      birthDay: asNumber(raw.birth_day)
    },
    stats:
      Object.keys(stat).length > 0
        ? { comments: asNumber(stat.comments), collects: asNumber(stat.collects) }
        : null
  };

  if (options.includeSummary) {
    const cut = truncateText(raw.summary, options.maxSummaryChars ?? 1500);
    result.summary = cut.text;
    if (cut.truncated) {
      result.summaryTruncated = true;
      if (cut.totalChars !== undefined) result.summaryTotalChars = cut.totalChars;
    }
  }

  if (options.includeInfobox) {
    const box = normalizeInfobox(raw.infobox);
    result.infobox = box.items;
    if (box.truncated) result.infoboxTruncated = true;
  }

  return result;
}

export function formatSubjectComment(
  rawInput: unknown,
  subjectId: number,
  maxCommentChars = 500
): SubjectComment {
  const raw = asRecord(rawInput);
  const user = asRecord(raw.user);
  const collectionStatus = asNumber(raw.type);
  const rawComment = typeof raw.comment === 'string' ? cleanBbcode(raw.comment) : null;
  const cut = truncateText(rawComment, maxCommentChars);
  const username = asString(user.username);
  const userId = asNumber(user.id);

  const result: SubjectComment = {
    id: asNumber(raw.id),
    subjectId,
    author: {
      id: userId,
      username,
      nickname: asString(user.nickname),
      avatar: userAvatarOf(user.avatar),
      url:
        username !== null
          ? `https://bgm.tv/user/${username}`
          : userId !== null
            ? `https://bgm.tv/user/${userId}`
            : null
    },
    rating: asNumber(raw.rate),
    collectionStatus,
    collectionStatusLabel:
      collectionStatus !== null ? (COLLECTION_TYPE_LABELS[collectionStatus] ?? null) : null,
    updatedAt: unixSecondsToIso(raw.updatedAt),
    comment: cut.text,
    url: `https://bgm.tv/subject/${subjectId}/comments`
  };

  if (cut.truncated && cut.totalChars !== undefined) {
    result.commentTruncated = true;
    result.commentTotalChars = cut.totalChars;
  }

  return result;
}
