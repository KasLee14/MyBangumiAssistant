/**
 * 视图站点外链
 *
 * 职责：按结果 kind 拼出 Bangumi 站点地址，渲染底部外链行。
 * 边界：只拼地址与校验协议，不判断页面是否可达。
 */
import type { ReactNode } from 'react';

/** 站点外链入参 */
export interface SiteLinkProps {
  /** 工具结果载荷 */
  data: unknown;
  /** 链接文案 */
  label?: string | null | undefined;
}

/** 缺省外链文案 */
const DEFAULT_LABEL = '在 Bangumi 打开 ↗';

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取正整数 id，0 视为缺失 */
function idOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

/** 取非空文本 */
function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** 取对象里的 url 文本 */
function urlOf(value: unknown): string | null {
  if (!isRecord(value)) return null;
  return textOf(value.url);
}

/** 按 kind 推出站点子页面，拿不到返回空串 */
export function siteUrlOf(data: unknown): string {
  if (!isRecord(data)) return '';
  const kind = textOf(data.kind);
  const subjectId = idOf(data.subjectId);
  const personId = idOf(data.personId);
  const id = idOf(data.id);
  if (kind === 'calendar') return 'https://bgm.tv/anime/calendar';
  const sourceQuery = textOf(data.sourceQuery);
  if ((kind === 'subject_search' || kind === 'subject_browse') && sourceQuery !== null) {
    return `https://bgm.tv/subject_search/${encodeURIComponent(sourceQuery)}`;
  }
  if (kind === 'person_search' && sourceQuery !== null) {
    return `https://bgm.tv/mono_search/${encodeURIComponent(sourceQuery)}?cat=prsn`;
  }
  if (kind === 'character_search' && sourceQuery !== null) {
    return `https://bgm.tv/subject_search/${encodeURIComponent(sourceQuery)}?cat=crt`;
  }
  if (kind === 'subject_browse') return 'https://bgm.tv/anime/browser';
  if (kind === 'subject_details' && id !== null) return `https://bgm.tv/subject/${id}`;
  if (kind === 'person_details' && id !== null) return `https://bgm.tv/person/${id}`;
  if (kind === 'character_details' && id !== null) return `https://bgm.tv/character/${id}`;
  if (kind === 'episode_details' && id !== null) return `https://bgm.tv/ep/${id}`;
  if (kind === 'subject_relations' && subjectId !== null) return `https://bgm.tv/subject/${subjectId}/relations`;
  if (kind === 'subject_characters' && subjectId !== null) return `https://bgm.tv/subject/${subjectId}/characters`;
  if (kind === 'subject_persons' && subjectId !== null) return `https://bgm.tv/subject/${subjectId}/persons`;
  if (kind === 'episodes' && subjectId !== null) return `https://bgm.tv/subject/${subjectId}/ep`;
  if (kind === 'subject_comments' && subjectId !== null) return `https://bgm.tv/subject/${subjectId}/comments`;
  if (kind === 'person_subjects' && personId !== null) return `https://bgm.tv/person/${personId}/works`;
  if (kind === 'person_characters' && personId !== null) return `https://bgm.tv/person/${personId}/works/voice`;
  if (kind === 'user_collections') {
    const username = textOf(data.username);
    if (username !== null) return `https://bgm.tv/user/${username}/collections`;
  }
  const inner = data.data;
  const innerUrl = urlOf(inner);
  if (innerUrl !== null) return innerUrl;
  if (Array.isArray(inner)) {
    const firstUrl = urlOf(inner[0]);
    if (firstUrl !== null) return firstUrl;
  }
  if (Array.isArray(data.days)) {
    for (const day of data.days) {
      if (!isRecord(day) || !Array.isArray(day.subjects)) continue;
      const dayUrl = urlOf(day.subjects[0]);
      if (dayUrl !== null) return dayUrl;
    }
  }
  return '';
}

/** 站点外链：拼不出地址时返回 null */
export function SiteLink({ data, label }: SiteLinkProps): ReactNode {
  const url = siteUrlOf(data);
  if (!/^https?:\/\//i.test(url)) return null;
  const text = label === null || label === undefined || label === '' ? DEFAULT_LABEL : label;
  return (
    <p className="vSrcRow">
      <a className="vSrc" href={url} target="_blank" rel="noreferrer">{text}</a>
    </p>
  );
}
