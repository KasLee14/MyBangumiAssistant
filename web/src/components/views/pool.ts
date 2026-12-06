/**
 * 会话数据池
 *
 * 职责：把会话条目里的工具结果索引成实体池与来源映射，供展示块取数。
 * 边界：不解析标记、不合成视图；标记与取数在 show/。
 */
import type {
  CharacterSummary,
  Episode,
  PersonCharacter,
  PersonSummary,
  SubjectCharacter,
  SubjectComment,
  SubjectSummary,
  ToolResultKind,
  TranscriptItemView,
  UserCollection,
} from '@bgm/contract';
import { RESULT_SPECS } from '@bgm/contract';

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

/** 判断是否普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取数组，非数组给空 */
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** 新建空池 */
function emptyPool(): ViewPool {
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

/** 写作品池 */
function putSubject(pool: ViewPool, entry: unknown): void {
  const subject = entry as SubjectSummary;
  if (typeof subject.id !== 'number') return;
  pool.subjects.set(subject.id, mergeRecord(pool.subjects.get(subject.id), subject));
}

/** 一个结果种类怎么进池 */
type Writer = (pool: ViewPool, data: Record<string, unknown>, item: TranscriptItemView) => void;

/** 作品列表：搜索、分类浏览、关联作品、参与作品共用 */
function writeSubjects(pool: ViewPool, data: Record<string, unknown>): void {
  for (const entry of asArray(data.data)) putSubject(pool, entry);
}

/** 人物搜索 */
function writePersonSearch(pool: ViewPool, data: Record<string, unknown>): void {
  for (const entry of asArray(data.data)) {
    const person = entry as PersonSummary;
    if (typeof person.id !== 'number') continue;
    pool.persons.set(person.id, mergeRecord(pool.persons.get(person.id), person));
    pool.personOrigins.set(person.id, 'person_search');
  }
}

/** Staff 名单 */
function writeSubjectPersons(pool: ViewPool, data: Record<string, unknown>): void {
  const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
  for (const entry of asArray(data.data)) {
    const person = entry as PersonSummary & { eps?: string };
    if (typeof person.id !== 'number') continue;
    pool.staff.set(person.id, mergeRecord(pool.staff.get(person.id), person));
    pool.personOrigins.set(person.id, 'subject_persons');
    if (subjectId !== null) pool.staffSubjects.set(person.id, subjectId);
  }
}

/** 角色搜索 */
function writeCharacterSearch(pool: ViewPool, data: Record<string, unknown>): void {
  for (const entry of asArray(data.data)) {
    const character = entry as CharacterSummary;
    if (typeof character.id !== 'number') continue;
    pool.characters.set(character.id, mergeRecord(pool.characters.get(character.id), character));
  }
}

/** 作品角色 */
function writeSubjectCharacters(pool: ViewPool, data: Record<string, unknown>): void {
  const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
  for (const entry of asArray(data.data)) {
    const character = entry as SubjectCharacter;
    if (typeof character.id !== 'number') continue;
    pool.subjectCharacters.set(character.id, mergeRecord(pool.subjectCharacters.get(character.id), character));
    if (subjectId !== null) pool.characterSubjects.set(character.id, subjectId);
  }
}

/** 声优作品 */
function writePersonCharacters(pool: ViewPool, data: Record<string, unknown>): void {
  const personId = typeof data.personId === 'number' ? data.personId : null;
  for (const entry of asArray(data.data)) {
    const character = entry as PersonCharacter;
    if (typeof character.character.id !== 'number') continue;
    pool.personCharacters.set(character.character.id, mergeRecord(pool.personCharacters.get(character.character.id), character));
    if (personId !== null) pool.characterPersons.set(character.character.id, personId);
  }
}

/** 章节列表 */
function writeEpisodes(pool: ViewPool, data: Record<string, unknown>): void {
  const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
  for (const entry of asArray(data.data)) {
    const episode = entry as Episode;
    if (typeof episode.id !== 'number') continue;
    pool.episodes.set(episode.id, mergeRecord(pool.episodes.get(episode.id), episode));
    if (subjectId !== null) pool.episodeSubjects.set(episode.id, subjectId);
  }
}

/** 四种详情 */
function writeDetails(pool: ViewPool, data: Record<string, unknown>): void {
  const inner = isRecord(data.data) ? data.data : null;
  const kind = data.kind;
  if (inner === null || typeof inner.id !== 'number' || typeof kind !== 'string') return;
  pool.details.set(`${kind}:${inner.id}`, data);
}

/** 评论流 */
function writeComments(pool: ViewPool, data: Record<string, unknown>): void {
  const subjectId = typeof data.subjectId === 'number' ? data.subjectId : null;
  if (subjectId === null) return;
  const current = pool.comments.get(subjectId) ?? [];
  const known = new Set(current.map(comment => comment.id));
  for (const entry of asArray(data.data)) {
    const comment = entry as SubjectComment;
    if (known.has(comment.id)) continue;
    known.add(comment.id);
    current.push(comment);
  }
  pool.comments.set(subjectId, current);
}

/** 公开收藏 */
function writeCollections(pool: ViewPool, data: Record<string, unknown>): void {
  const username = typeof data.username === 'string' ? data.username : null;
  if (username === null) return;
  const current = pool.collections.get(username) ?? [];
  const known = new Set(current.map(entry => entry.subjectId));
  for (const entry of asArray(data.data)) {
    const collection = entry as UserCollection;
    if (known.has(collection.subjectId)) continue;
    known.add(collection.subjectId);
    current.push(collection);
  }
  pool.collections.set(username, current);
}

/** 放送表 */
function writeCalendar(pool: ViewPool, data: Record<string, unknown>): void {
  pool.calendar = data;
  for (const day of asArray(data.days)) {
    if (!isRecord(day)) continue;
    for (const entry of asArray(day.subjects)) putSubject(pool, entry);
  }
}

/** 不进池的结果种类 */
function writeNothing(): void {}

/** 结果种类到写池函数：新增种类漏写时编译失败 */
const WRITERS: { readonly [K in ToolResultKind]: Writer } = {
  subject_search: writeSubjects,
  person_search: writePersonSearch,
  character_search: writeCharacterSearch,
  calendar: writeCalendar,
  subject_browse: writeSubjects,
  subject_details: writeDetails,
  person_details: writeDetails,
  character_details: writeDetails,
  episode_details: writeDetails,
  subject_relations: writeSubjects,
  subject_characters: writeSubjectCharacters,
  subject_persons: writeSubjectPersons,
  episodes: writeEpisodes,
  person_subjects: writeSubjects,
  person_characters: writePersonCharacters,
  subject_comments: writeComments,
  user_collections: writeCollections,
  releases: writeNothing,
};

/** 从会话条目建池：结果按实体 id 索引，同 id 合并时保留非空字段 */
export function buildPool(items: readonly TranscriptItemView[]): ViewPool {
  const pool = emptyPool();
  const writers: Readonly<Record<string, Writer | undefined>> = WRITERS;
  for (const item of items) {
    if (item.kind !== 'tool') continue;
    const data = item.result?.data;
    if (!isRecord(data)) continue;
    const kind = data.kind;
    if (typeof kind !== 'string') continue;
    const writer = writers[kind];
    if (writer === undefined) continue;
    writer(pool, data, item);
  }
  return pool;
}

/** 找拥有该结果种类的工具名，供事件条目复用 */
export function toolNameForKind(kind: string): string | undefined {
  return kind in RESULT_SPECS ? RESULT_SPECS[kind as ToolResultKind].tool : undefined;
}
