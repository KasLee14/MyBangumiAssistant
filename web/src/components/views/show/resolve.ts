/**
 * 展示取数
 *
 * 职责：按意图从会话池取数据，组装成结果种类与视图载荷。
 * 边界：不解析标记、不渲染组件；正文裁剪在 consume。
 */
import type {
  ShowIntent,
  SubjectComment,
  SubjectSummary,
  ToolResultKind,
  ToolResultOf,
  UserCollection
} from '@bgm/contract';
import { COMMENT_SHOW_LIMIT, syntheticPage } from '@bgm/contract';

import type { ViewPool } from '../pool';
import type { ShowBlock } from './parse';

/** 一种结果种类的取数结果：成功给载荷与未取到条数，失败给缺什么 */
export type ShowDataOf<K extends ToolResultKind> =
  | {
      readonly kind: K;
      readonly payload: ToolResultOf<K>;
      readonly dropped?: number;
    }
  | { readonly missing: string };

/** 任一结果种类的取数结果 */
export type ShowData = { [K in ToolResultKind]: ShowDataOf<K> }[ToolResultKind];

/** 判断是否取数失败 */
export function isMissing(data: ShowData): data is { readonly missing: string } {
  return 'missing' in data;
}

/** 拆 id 列表：重复的只留一次 */
function idsOf(param: string | undefined): number[] {
  if (param === undefined) return [];
  const out: number[] = [];
  for (const value of param.split(',')) {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0 && !out.includes(id)) out.push(id);
  }
  return out;
}

/** 拆资源 ID 列表：保持引用顺序并去重 */
function releaseIdsOf(param: string | undefined): string[] {
  if (param === undefined) return [];
  const out: string[] = [];
  for (const value of param.split(',')) {
    const id = value.trim();
    if (id !== '' && !out.includes(id)) out.push(id);
  }
  return out;
}

/** 按 id 顺序从作品池里挑 */
function pickSubjects(pool: ViewPool, list: readonly number[]): SubjectSummary[] {
  const out: SubjectSummary[] = [];
  for (const id of list) {
    const subject = pool.subjects.get(id);
    if (subject !== undefined) out.push(subject);
  }
  return out;
}

/** 同源搜索词：全部同源才给词，混合来源给 null */
function sourceOf(pool: ViewPool, ids: readonly (number | null)[]): string | null {
  if (ids.length === 0) return null;
  const queries = ids.map(id => (id === null ? undefined : pool.subjectQueries.get(id)));
  const first = queries[0];
  if (first === undefined) return null;
  return queries.every(query => query === first) ? first : null;
}

/** 缺省按评分降序，缺失垫底 */
function byScore(left: SubjectSummary, right: SubjectSummary): number {
  return (right.score ?? -1) - (left.score ?? -1);
}

/** 按 basis 排序；未给 basis 时按评分降序 */
function sortSubjects(
  items: readonly SubjectSummary[],
  basis: string | undefined
): SubjectSummary[] {
  const copy = [...items];
  if (basis === 'rank')
    return copy.sort((left, right) => (left.rank ?? Infinity) - (right.rank ?? Infinity));
  if (basis === 'date')
    return copy.sort((left, right) => (right.date ?? '').localeCompare(left.date ?? ''));
  if (basis === 'count')
    return copy.sort((left, right) => (right.ratingCount ?? -1) - (left.ratingCount ?? -1));
  return copy.sort(byScore);
}

/** 按"源 id"过滤池里的条目，保持池内顺序 */
function entriesOfSource<T>(
  store: Map<number, T>,
  sourceOf: (id: number) => number | undefined,
  source: number
): T[] {
  const out: T[] = [];
  for (const [id, item] of store) {
    if (sourceOf(id) === source) out.push(item);
  }
  return out;
}

/** 放送表：整周或某一天 */
function airing(pool: ViewPool, weekdayParam: string | undefined): ShowDataOf<'calendar'> {
  const calendar = pool.calendar;
  if (calendar === null) return { missing: '放送表' };
  const data = calendar as unknown as ToolResultOf<'calendar'>;
  if (weekdayParam === undefined) return { kind: 'calendar', payload: data };
  const weekday = Number(weekdayParam);
  const day = data.days.find(item => item.weekday.id === weekday);
  if (weekday < 1 || weekday > 7) return { missing: '这一天的放送记录' };
  if (day === undefined) return { missing: '这一天的放送记录' };
  return { kind: 'calendar', payload: { ...data, days: [day], focus: { weekday } } };
}

/** 放送表：某天或整周 */
function airingOf(block: ShowBlock, pool: ViewPool): ShowDataOf<'calendar'> {
  return airing(pool, block.params.weekday);
}

/** 条目比较：按 id 从作品池挑并排序 */
function ranked(block: ShowBlock, pool: ViewPool): ShowDataOf<'subject_browse'> {
  const wanted = idsOf(block.params.subjects);
  const data = pickSubjects(pool, wanted);
  if (data.length === 0) return { missing: '这几部作品的条目' };
  const dropped = wanted.length - data.length;
  const sourceQuery = sourceOf(
    pool,
    data.map(item => item.id)
  );
  return {
    kind: 'subject_browse',
    payload: {
      kind: 'subject_browse',
      visibility: 'public_sfw',
      data: sortSubjects(data, block.params.basis),
      ...(sourceQuery === null ? {} : { sourceQuery }),
      page: syntheticPage(data.length)
    },
    ...(dropped > 0 ? { dropped } : {})
  };
}

/** 角色与声优 */
function cast(block: ShowBlock, pool: ViewPool): ShowDataOf<'subject_characters'> {
  const subject = Number(block.params.subject);
  const data = entriesOfSource(
    pool.subjectCharacters,
    id => pool.characterSubjects.get(id),
    subject
  );
  if (data.length === 0) return { missing: '这部作品的角色' };
  return {
    kind: 'subject_characters',
    payload: {
      kind: 'subject_characters',
      subjectId: subject,
      data,
      page: syntheticPage(data.length)
    }
  };
}

/** 制作人员 */
function staff(block: ShowBlock, pool: ViewPool): ShowDataOf<'subject_persons'> {
  const subject = Number(block.params.subject);
  const data = entriesOfSource(pool.staff, id => pool.staffSubjects.get(id), subject);
  if (data.length === 0) return { missing: '这部作品的工作人员' };
  return {
    kind: 'subject_persons',
    payload: { kind: 'subject_persons', subjectId: subject, data, page: syntheticPage(data.length) }
  };
}

/** 配音角色 */
function works(block: ShowBlock, pool: ViewPool): ShowDataOf<'person_characters'> {
  const person = Number(block.params.person);
  const data = entriesOfSource(pool.personCharacters, id => pool.characterPersons.get(id), person);
  if (data.length === 0) return { missing: '这位声优的配音角色' };
  return {
    kind: 'person_characters',
    payload: { kind: 'person_characters', personId: person, data, page: syntheticPage(data.length) }
  };
}

/** 章节列表 */
function episodes(block: ShowBlock, pool: ViewPool): ShowDataOf<'episodes'> {
  const subject = Number(block.params.subject);
  const data = entriesOfSource(pool.episodes, id => pool.episodeSubjects.get(id), subject);
  if (data.length === 0) return { missing: '这部作品的章节' };
  return {
    kind: 'episodes',
    payload: { kind: 'episodes', subjectId: subject, data, page: syntheticPage(data.length) }
  };
}

/** 单条档案 */
function archive(block: ShowBlock, pool: ViewPool): ShowData {
  const entity = (['subject', 'person', 'character', 'episode'] as const).find(
    key => block.params[key] !== undefined
  );
  if (entity === undefined) return { missing: '档案' };
  const kind = `${entity}_details` as ToolResultKind;
  const payload = pool.details.get(`${kind}:${Number(block.params[entity])}`);
  if (payload === undefined) return { missing: '这条档案' };
  return { kind, payload: payload as ToolResultOf<ToolResultKind> } as ShowData;
}

/** 评论流 */
function comments(block: ShowBlock, pool: ViewPool): ShowDataOf<'subject_comments'> {
  const subject = Number(block.params.subject);
  const stored = pool.comments.get(subject);
  if (stored === undefined || stored.length === 0) return { missing: '这部作品的评论' };
  const wanted = idsOf(block.params.ids);
  const picked =
    wanted.length === 0
      ? stored
      : wanted
          .map(id => stored.find(item => item.id === id))
          .filter((item): item is SubjectComment => item !== undefined);
  const data = picked.slice(0, COMMENT_SHOW_LIMIT);
  if (data.length === 0) return { missing: '这几条评论' };
  const dropped = wanted.length === 0 ? 0 : wanted.length - picked.length;
  return {
    kind: 'subject_comments',
    payload: {
      kind: 'subject_comments',
      source: 'next.bgm.tv/p1',
      subjectId: subject,
      data,
      page: syntheticPage(data.length)
    },
    ...(dropped > 0 ? { dropped } : {})
  };
}

/** 公开收藏：可只挑指定的几部 */
function collections(block: ShowBlock, pool: ViewPool): ShowDataOf<'user_collections'> {
  const username = block.params.user ?? '';
  const stored = pool.collections.get(username);
  if (stored === undefined || stored.length === 0) return { missing: '这个用户的公开收藏' };
  const wanted = idsOf(block.params.ids);
  const picked =
    wanted.length === 0
      ? stored
      : wanted
          .map(id => stored.find(item => item.subjectId === id))
          .filter((item): item is UserCollection => item !== undefined);
  if (picked.length === 0) return { missing: '这几部收藏' };
  const dropped = wanted.length === 0 ? 0 : wanted.length - picked.length;
  return {
    kind: 'user_collections',
    payload: {
      kind: 'user_collections',
      visibility: 'public',
      username,
      data: picked,
      page: syntheticPage(picked.length)
    },
    ...(dropped > 0 ? { dropped } : {})
  };
}

/** 实体列表：作品、人物、角色三种，按参数命中 */
function entities(block: ShowBlock, pool: ViewPool): ShowData {
  const subjectIds = idsOf(block.params.subjects);
  const subjects = pickSubjects(pool, subjectIds);
  if (subjects.length > 0) {
    const sourceQuery = sourceOf(
      pool,
      subjects.map(item => item.id)
    );
    return {
      kind: 'subject_search',
      payload: {
        kind: 'subject_search',
        visibility: 'public_sfw',
        data: subjects,
        ...(sourceQuery === null ? {} : { sourceQuery }),
        page: syntheticPage(subjects.length)
      },
      ...(subjectIds.length > subjects.length
        ? { dropped: subjectIds.length - subjects.length }
        : {})
    };
  }
  const personIds = idsOf(block.params.persons);
  const persons = personIds.map(id => pool.persons.get(id)).filter(item => item !== undefined);
  if (persons.length > 0) {
    return {
      kind: 'person_search',
      payload: { kind: 'person_search', data: persons, page: syntheticPage(persons.length) },
      ...(personIds.length > persons.length ? { dropped: personIds.length - persons.length } : {})
    };
  }
  const characterIds = idsOf(block.params.characters);
  const characters = characterIds
    .map(id => pool.characters.get(id))
    .filter(item => item !== undefined);
  if (characters.length > 0) {
    return {
      kind: 'character_search',
      payload: {
        kind: 'character_search',
        visibility: 'public_sfw',
        data: characters,
        page: syntheticPage(characters.length)
      },
      ...(characterIds.length > characters.length
        ? { dropped: characterIds.length - characters.length }
        : {})
    };
  }
  return { missing: '这组条目' };
}

/** 资源版本：按作品取最近一次结果，或用 ids 精确引用本次筛选 */
function releases(block: ShowBlock, pool: ViewPool): ShowDataOf<'releases'> {
  const bgm = Number(block.params.bgm);
  const stored = pool.releases.get(bgm);
  if (stored === undefined || stored.length === 0) return { missing: '这部作品的资源' };
  const latest = stored[stored.length - 1]!;
  const wanted = releaseIdsOf(block.params.ids);
  if (wanted.length === 0) return { kind: 'releases', payload: latest };
  const byId = new Map<string, (typeof latest.releases)[number]>();
  for (const result of [...stored].reverse()) {
    for (const release of result.releases) {
      if (!byId.has(release.releaseId)) byId.set(release.releaseId, release);
    }
  }
  const picked = wanted
    .map(id => byId.get(id))
    .filter((release): release is (typeof latest.releases)[number] => release !== undefined);
  if (picked.length === 0) return { missing: '这几条资源' };
  const source =
    [...stored]
      .reverse()
      .find(result => result.releases.some(release => wanted.includes(release.releaseId))) ??
    latest;
  const dropped = wanted.length - picked.length;
  return {
    kind: 'releases',
    payload: {
      ...source,
      releases: picked,
      versionCount: picked.length,
      matchedCount: picked.filter(release => release.preferred === true).length,
      page: syntheticPage(picked.length)
    },
    ...(dropped > 0 ? { dropped } : {})
  };
}

/** 意图到取数函数：新增意图漏写时编译失败 */
const RESOLVERS: Readonly<Record<ShowIntent, (block: ShowBlock, pool: ViewPool) => ShowData>> = {
  airing: airingOf,
  ranked,
  cast,
  staff,
  works,
  episodes,
  archive,
  comments,
  collections,
  entities,
  releases
};

/** 按意图取数 */
export function resolveShow(block: ShowBlock, pool: ViewPool): ShowData {
  return RESOLVERS[block.intent](block, pool);
}

/** 判断是否普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 收集载荷里出现过的名称：作品、人物、角色、声优与评论作者 */
function collectNames(value: unknown, out: Set<string>): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectNames(entry, out);
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, entry] of Object.entries(value)) {
    if ((key === 'name' || key === 'nameCn' || key === 'nickname') && typeof entry === 'string') {
      const name = entry.trim();
      if (name.length >= 2) out.add(name);
      continue;
    }
    if (typeof entry === 'object' && entry !== null) collectNames(entry, out);
  }
}

/** 载荷里已展示的实体名：正文复述这些名字即算重复 */
export function entityNamesOf(payload: Record<string, unknown>): readonly string[] {
  const out = new Set<string>();
  collectNames(payload, out);
  return [...out];
}
