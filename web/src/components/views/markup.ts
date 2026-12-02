/**
 * 视图标记
 *
 * 职责：解析正文里的视图标记、维护会话数据池、按视图规格合成组件入参。
 * 边界：不渲染、不判空；渲染在 AssistantBody 与 ToolResultView。
 */
import type {
  CharacterSummary,
  Episode,
  PageMeta,
  PersonCharacter,
  PersonSummary,
  SubjectCharacter,
  SubjectComment,
  SubjectSummary,
  ToolResultKind,
  TranscriptItemView,
  UserCollection,
  ViewName,
} from '@bgm/contract';
import { RESULT_SPECS } from '@bgm/contract';

/** 视图名：由跨端契约给，决定用哪个组件与哪种形态 */
export type { ViewName } from '@bgm/contract';

/** 一条解析后的标记 */
export interface ViewMarkup {
  /** 视图名 */
  readonly name: ViewName;
  /** 选择器：实体 id 或用户名 */
  readonly selector: readonly string[];
  /** 原始行，降级时原样显示 */
  readonly raw: string;
}

/** 会话数据池：同一实体在池里只保留最新一份 */
export interface ViewPool {
  /** 作品摘要，按作品 id 索引 */
  readonly subjects: Map<number, SubjectSummary>;
  /** 人物摘要，按人物 id 索引 */
  readonly persons: Map<number, PersonSummary>;
  /** Staff 人物，带职位与集数 */
  readonly staff: Map<number, PersonSummary & { eps?: string }>;
  /** 角色摘要，按角色 id 索引 */
  readonly characters: Map<number, CharacterSummary>;
  /** 作品角色，带关系与声优 */
  readonly subjectCharacters: Map<number, SubjectCharacter>;
  /** 声优作品，带配音角色与作品名 */
  readonly personCharacters: Map<number, PersonCharacter>;
  /** 章节，按章节 id 索引 */
  readonly episodes: Map<number, Episode>;
  /** 详情结果，键为 kind:id */
  readonly details: Map<string, Record<string, unknown>>;
  /** 评论，按作品 id 聚合 */
  readonly comments: Map<number, SubjectComment[]>;
  /** 公开收藏，按用户名聚合 */
  readonly collections: Map<string, UserCollection[]>;
  /** 作品来源搜索词，按作品 id 索引 */
  readonly queries: Map<number, string>;
  /** 人物来源搜索词，按人物 id 索引 */
  readonly personQueries: Map<number, string>;
  /** 角色来源搜索词，按角色 id 索引 */
  readonly characterQueries: Map<number, string>;
  /** 人物最近写入来源，按人物 id 索引 */
  readonly personOrigins: Map<number, 'person_search' | 'subject_persons'>;
  /** Staff 名单的源作品，按人物 id 索引 */
  readonly staffSubjects: Map<number, number>;
  /** 作品角色的源作品，按角色 id 索引 */
  readonly characterSubjects: Map<number, number>;
  /** 声优作品的源人物，按角色 id 索引 */
  readonly characterPersons: Map<number, number>;
  /** 章节的源作品，按章节 id 索引 */
  readonly episodeSubjects: Map<number, number>;
  /** 最近一次放送表 */
  calendar: Record<string, unknown> | null;
}

/** 标记正则：允许列表、引用与有序列表前缀，整行只放标记 */
const MARKUP = /^\s*(?:[-*>]\s+|\d+[.)]\s+)?\[\[view:([a-z][a-z-]*)(?:\|([^\]]*))?\]\]\s*$/;

/** 卡片墙与表格的分界：不超过这个数出卡片墙 */
const SUBJECT_CARDS_LIMIT = 4;

/** 判断是否普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取数组，非数组给空 */
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** 分页：合成视图只用于展示，不参与续页 */
function pageOf(count: number): PageMeta {
  return {
    total: count,
    limit: count,
    offset: 0,
    returnedCount: count,
    nextOffset: null,
    hasMore: false,
    complete: true,
    totalKind: 'exact',
  };
}

/** 新建空池 */
export function emptyPool(): ViewPool {
  return {
    subjects: new Map(),
    persons: new Map(),
    staff: new Map(),
    characters: new Map(),
    subjectCharacters: new Map(),
    personCharacters: new Map(),
    episodes: new Map(),
    details: new Map(),
    comments: new Map(),
    collections: new Map(),
    queries: new Map(),
    personQueries: new Map(),
    characterQueries: new Map(),
    personOrigins: new Map(),
    staffSubjects: new Map(),
    characterSubjects: new Map(),
    characterPersons: new Map(),
    episodeSubjects: new Map(),
    calendar: null,
  };
}

/** 同 id 合并：新值非空才覆盖旧值，保留评分与排名 */
function mergeRecord<T extends object>(old: T | undefined, next: T): T {
  if (old === undefined) return next;
  const merged = { ...old } as Record<string, unknown>;
  for (const [key, value] of Object.entries(next)) {
    if (value !== null && value !== undefined) merged[key] = value;
  }
  return merged as T;
}

/** 取一次 search 调用的关键词：优先参数原文，回退参数摘要 */
function queryOf(item: { argsText?: string; summary: string }): string | null {
  if (item.argsText !== undefined) {
    try {
      const parsed = JSON.parse(item.argsText) as { keyword?: unknown };
      if (typeof parsed.keyword === 'string' && parsed.keyword.trim() !== '') return parsed.keyword.trim();
    } catch { /* 参数原文被截断或不是 JSON 时回退摘要 */ }
  }
  const summary = item.summary.trim();
  return summary === '' ? null : summary;
}

/** 从会话条目建池：结果按实体 id 索引，同 id 合并时保留非空字段 */
export function buildPool(items: readonly TranscriptItemView[]): ViewPool {
  const pool = emptyPool();
  for (const item of items) {
    if (item.kind !== 'tool') continue;
    const data = item.result?.data;
    if (!isRecord(data)) continue;
    const kind = data.kind;
    if (typeof kind !== 'string') continue;

    if (kind === 'subject_search' || kind === 'subject_browse' || kind === 'subject_relations' || kind === 'person_subjects') {
      const query = kind === 'subject_search' ? queryOf(item) : null;
      for (const entry of asArray(data.data)) {
        const subject = entry as SubjectSummary;
        if (typeof subject.id !== 'number') continue;
        pool.subjects.set(subject.id, mergeRecord(pool.subjects.get(subject.id), subject));
        if (query !== null && !pool.queries.has(subject.id)) pool.queries.set(subject.id, query);
      }
      continue;
    }
    if (kind === 'person_search') {
      const query = queryOf(item);
      for (const entry of asArray(data.data)) {
        const person = entry as PersonSummary;
        if (typeof person.id !== 'number') continue;
        pool.persons.set(person.id, mergeRecord(pool.persons.get(person.id), person));
        pool.personOrigins.set(person.id, 'person_search');
        if (query !== null && !pool.personQueries.has(person.id)) pool.personQueries.set(person.id, query);
      }
      continue;
    }
    if (kind === 'subject_persons') {
      const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
      for (const entry of asArray(data.data)) {
        const person = entry as PersonSummary & { eps?: string };
        if (typeof person.id !== 'number') continue;
        pool.staff.set(person.id, mergeRecord(pool.staff.get(person.id), person));
        pool.personOrigins.set(person.id, 'subject_persons');
        if (subjectId !== null) pool.staffSubjects.set(person.id, subjectId);
      }
      continue;
    }
    if (kind === 'character_search') {
      const query = queryOf(item);
      for (const entry of asArray(data.data)) {
        const character = entry as CharacterSummary;
        if (typeof character.id !== 'number') continue;
        pool.characters.set(character.id, mergeRecord(pool.characters.get(character.id), character));
        if (query !== null && !pool.characterQueries.has(character.id)) pool.characterQueries.set(character.id, query);
      }
      continue;
    }
    if (kind === 'subject_characters') {
      const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
      for (const entry of asArray(data.data)) {
        const character = entry as SubjectCharacter;
        if (typeof character.id !== 'number') continue;
        pool.subjectCharacters.set(character.id, mergeRecord(pool.subjectCharacters.get(character.id), character));
        if (subjectId !== null) pool.characterSubjects.set(character.id, subjectId);
      }
      continue;
    }
    if (kind === 'person_characters') {
      const personId = typeof data.personId === 'number' ? data.personId : null;
      for (const entry of asArray(data.data)) {
        const character = entry as PersonCharacter;
        if (typeof character.character.id !== 'number') continue;
        pool.personCharacters.set(character.character.id, mergeRecord(pool.personCharacters.get(character.character.id), character));
        if (personId !== null) pool.characterPersons.set(character.character.id, personId);
      }
      continue;
    }
    if (kind === 'episodes') {
      const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
      for (const entry of asArray(data.data)) {
        const episode = entry as Episode;
        if (typeof episode.id !== 'number') continue;
        pool.episodes.set(episode.id, mergeRecord(pool.episodes.get(episode.id), episode));
        if (subjectId !== null) pool.episodeSubjects.set(episode.id, subjectId);
      }
      continue;
    }
    if (kind === 'subject_details' || kind === 'person_details' || kind === 'character_details' || kind === 'episode_details') {
      const inner = isRecord(data.data) ? data.data : null;
      if (inner !== null && typeof inner.id === 'number') pool.details.set(`${kind}:${inner.id}`, data);
      continue;
    }
    if (kind === 'subject_comments') {
      const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
      if (subjectId === null) continue;
      const current = pool.comments.get(subjectId) ?? [];
      const known = new Set(current.map(comment => comment.id));
      for (const entry of asArray(data.data)) {
        const comment = entry as SubjectComment;
        if (!known.has(comment.id)) {
          known.add(comment.id);
          current.push(comment);
        }
      }
      pool.comments.set(subjectId, current);
      continue;
    }
    if (kind === 'user_collections') {
      const username = typeof data.username === 'string' ? data.username : null;
      if (username === null) continue;
      const current = pool.collections.get(username) ?? [];
      const known = new Set(current.map(entry => entry.subjectId));
      for (const entry of asArray(data.data)) {
        const collection = entry as UserCollection;
        if (!known.has(collection.subjectId)) {
          known.add(collection.subjectId);
          current.push(collection);
        }
      }
      pool.collections.set(username, current);
      continue;
    }
    if (kind === 'calendar') {
      pool.calendar = data;
      for (const day of asArray(data.days)) {
        if (!isRecord(day)) continue;
        for (const entry of asArray(day.subjects)) {
          const subject = entry as SubjectSummary;
          if (typeof subject.id !== 'number') continue;
          pool.subjects.set(subject.id, mergeRecord(pool.subjects.get(subject.id), subject));
        }
      }
    }
  }
  return pool;
}

/** 把选择器里的数字 id 取出来 */
function idsOf(selector: readonly string[]): number[] {
  return selector
    .map(value => Number(value))
    .filter(value => Number.isInteger(value) && value > 0);
}

/** 按 id 取池里的条目；选择器为空时取全池 */
function pickById<T>(store: Map<number, T>, selector: readonly string[]): T[] {
  const wanted = idsOf(selector);
  if (wanted.length === 0) return [...store.values()];
  return wanted.map(id => store.get(id)).filter((entry): entry is T => entry !== undefined);
}

/** 详情视图：单 id 从池里取整份结果 */
function detailOf(pool: ViewPool, kind: string, selector: readonly string[]): Record<string, unknown> | null {
  const id = idsOf(selector)[0];
  return id === undefined ? null : pool.details.get(`${kind}:${id}`) ?? null;
}

/** 一个视图的合成规则 */
interface ViewSpec {
  /** 合成组件入参 */
  pick(pool: ViewPool, selector: readonly string[]): Record<string, unknown> | null;
}

/** 视图名到合成规则；一个视图可合成多种形态 */
export const VIEW_SPECS: Record<ViewName, ViewSpec> = {
  'subject-list': {
    pick: (pool, selector) => {
      const data = pickById(pool.subjects, selector);
      if (data.length === 0) return null;
      const kind = data.length <= SUBJECT_CARDS_LIMIT ? 'subject_search' : 'subject_browse';
      const query = data
        .map(subject => (typeof subject.id === 'number' ? pool.queries.get(subject.id) : undefined))
        .find(value => value !== undefined);
      return {
        kind,
        visibility: 'public_sfw',
        data,
        page: pageOf(data.length),
        ...(query === undefined ? {} : { sourceQuery: query }),
      };
    },
  },
  'person-list': {
    pick: (pool, selector) => {
      const ids = idsOf(selector);
      const staffHits: (PersonSummary & { eps?: string })[] = [];
      const personHits: PersonSummary[] = [];
      if (ids.length === 0) {
        personHits.push(...pool.persons.values());
        if (personHits.length === 0) staffHits.push(...pool.staff.values());
      } else {
        for (const id of ids) {
          if (pool.personOrigins.get(id) === 'subject_persons') {
            const item = pool.staff.get(id);
            if (item !== undefined) staffHits.push(item);
            continue;
          }
          const item = pool.persons.get(id) ?? pool.staff.get(id);
          if (item !== undefined) personHits.push(item);
        }
      }
      if (staffHits.length > 0 && personHits.length === 0) {
        const subjectId = staffHits
          .map(item => (typeof item.id === 'number' ? pool.staffSubjects.get(item.id) : undefined))
          .find(value => value !== undefined);
        return { kind: 'subject_persons', subjectId: subjectId ?? 0, data: staffHits, page: pageOf(staffHits.length) };
      }
      const data = [...personHits, ...staffHits];
      if (data.length === 0) return null;
      const query = data
        .map(item => (typeof item.id === 'number' ? pool.personQueries.get(item.id) : undefined))
        .find(value => value !== undefined);
      return {
        kind: 'person_search',
        data,
        page: pageOf(data.length),
        ...(query === undefined ? {} : { sourceQuery: query }),
      };
    },
  },
  'character-list': {
    pick: (pool, selector) => {
      const data = pickById(pool.characters, selector);
      if (data.length === 0) return null;
      const query = data
        .map(character => (typeof character.id === 'number' ? pool.characterQueries.get(character.id) : undefined))
        .find(value => value !== undefined);
      return {
        kind: 'character_search',
        visibility: 'public_sfw',
        data,
        page: pageOf(data.length),
        ...(query === undefined ? {} : { sourceQuery: query }),
      };
    },
  },
  'subject-characters': {
    pick: (pool, selector) => {
      const data = pickById(pool.subjectCharacters, selector);
      if (data.length === 0) return null;
      const subjectId = data
        .map(character => (typeof character.id === 'number' ? pool.characterSubjects.get(character.id) : undefined))
        .find(value => value !== undefined);
      return { kind: 'subject_characters', subjectId: subjectId ?? 0, data, page: pageOf(data.length) };
    },
  },
  'person-characters': {
    pick: (pool, selector) => {
      const data = pickById(pool.personCharacters, selector);
      if (data.length === 0) return null;
      const personId = data
        .map(character => (typeof character.character.id === 'number' ? pool.characterPersons.get(character.character.id) : undefined))
        .find(value => value !== undefined);
      return { kind: 'person_characters', personId: personId ?? 0, data, page: pageOf(data.length) };
    },
  },
  'episode-list': {
    pick: (pool, selector) => {
      const data = pickById(pool.episodes, selector);
      if (data.length === 0) return null;
      const subjectId = data
        .map(episode => (typeof episode.id === 'number' ? pool.episodeSubjects.get(episode.id) : undefined))
        .find(value => value !== undefined);
      return { kind: 'episodes', subjectId: subjectId ?? 0, data, page: pageOf(data.length) };
    },
  },
  'subject-detail': { pick: (pool, selector) => detailOf(pool, 'subject_details', selector) },
  'person-detail': { pick: (pool, selector) => detailOf(pool, 'person_details', selector) },
  'character-detail': { pick: (pool, selector) => detailOf(pool, 'character_details', selector) },
  'episode-detail': { pick: (pool, selector) => detailOf(pool, 'episode_details', selector) },
  'comment-stream': {
    pick: (pool, selector) => {
      const subjectId = idsOf(selector)[0];
      if (subjectId === undefined) return null;
      const data = pool.comments.get(subjectId);
      if (data === undefined || data.length === 0) return null;
      return { kind: 'subject_comments', source: 'next.bgm.tv/p1', subjectId, data, page: pageOf(data.length) };
    },
  },
  'collection-list': {
    pick: (pool, selector) => {
      const username = selector[0];
      if (username === undefined) return null;
      const data = pool.collections.get(username);
      if (data === undefined || data.length === 0) return null;
      return { kind: 'user_collections', visibility: 'public', username, data, page: pageOf(data.length) };
    },
  },
  calendar: { pick: pool => pool.calendar },
};

/** 解析一行标记；不是标记或视图名未知时返回 null */
export function parseViewMarkup(line: string): ViewMarkup | null {
  const match = MARKUP.exec(line);
  if (match === null) return null;
  const name = match[1] as ViewName;
  if (!(name in VIEW_SPECS)) return null;
  const selector = (match[2] ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(value => value !== '');
  return { name, selector, raw: line.trim() };
}

/** 行里是否出现了标记雏形：用于区分「未知视图名」与普通文本 */
export function looksLikeMarkup(line: string): boolean {
  return line.includes('[[view:');
}

/** 合成组件入参；数据缺失返回 null，由调用方降级原文 */
export function buildView(markup: ViewMarkup, pool: ViewPool): Record<string, unknown> | null {
  return VIEW_SPECS[markup.name].pick(pool, markup.selector);
}

/** 去重键：视图名加排序后的选择器 */
export function viewKey(markup: ViewMarkup): string {
  return `${markup.name}|${[...markup.selector].sort().join(',')}`;
}

/** 找拥有该结果种类的工具名，供 ToolResultView 复用 */
export function toolNameForKind(kind: string): string | undefined {
  return kind in RESULT_SPECS ? RESULT_SPECS[kind as ToolResultKind].tool : undefined;
}
