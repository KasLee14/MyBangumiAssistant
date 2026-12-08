/**
 * get_relations 执行
 *
 * 职责：源类型与 kind 的互斥校验，分派到六类关联读取。
 * 边界：参数已由 schema 解析；HTTP 与字段投影在 utils/bangumi。
 */
import type * as z from 'zod';

import type { PersonCharacter, PersonSummary, SubjectCharacter, ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import {
  asArray,
  asRecord,
  BangumiError,
  buildPageMeta,
  formatEpisode,
  formatPersonSummary,
  formatSubjectSummary,
  imageUrlOf,
  SUBJECT_TYPE_LABELS
} from '../../../../utils/bangumi/index.js';
import { rejectUnexpectedFields } from '../../../lib/contract.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<
  | ToolResultOf<'subject_relations'>
  | ToolResultOf<'subject_characters'>
  | ToolResultOf<'subject_persons'>
  | ToolResultOf<'episodes'>
  | ToolResultOf<'person_subjects'>
  | ToolResultOf<'person_characters'>
> {
  if (args.source_type === 'subject') {
    if (args.kind === 'subjects') {
      throw new BangumiError('INVALID_INPUT', 'source_type="subject" 不支持 kind="subjects"。', {
        hint: '查作品的关联作品请使用 kind="relations"。'
      });
    }
    if (args.kind === 'episodes') {
      rejectUnexpectedFields(
        'get_relations(subject, episodes)',
        { filter_role: args.filter_role, subject_type: args.subject_type },
        '查章节列表仅支持 episode_type、limit、offset。'
      );
      return handleGetEpisodes(
        client,
        {
          subject_id: args.source_id,
          episode_type: args.episode_type,
          limit: args.limit,
          offset: args.offset
        },
        signal
      );
    }
    rejectUnexpectedFields(
      `get_relations(subject, ${args.kind})`,
      { subject_type: args.subject_type, episode_type: args.episode_type },
      '作品关联/角色/制作人员查询支持 filter_role、limit、offset。'
    );
    if (args.kind === 'relations') {
      return handleGetSubjectRelations(
        client,
        {
          subject_id: args.source_id,
          relation: args.filter_role,
          limit: args.limit,
          offset: args.offset
        },
        signal
      );
    }
    if (args.kind === 'characters') {
      return handleGetSubjectCharacters(
        client,
        {
          subject_id: args.source_id,
          relation: args.filter_role,
          limit: args.limit,
          offset: args.offset
        },
        signal
      );
    }
    return handleGetSubjectPersons(
      client,
      {
        subject_id: args.source_id,
        relation: args.filter_role,
        limit: args.limit,
        offset: args.offset
      },
      signal
    );
  }
  if (args.kind !== 'subjects' && args.kind !== 'characters') {
    throw new BangumiError('INVALID_INPUT', `source_type="person" 不支持 kind="${args.kind}"。`, {
      hint: '人物查询仅支持 kind="subjects"（制作参与作品）或 kind="characters"（配音/出演角色）。'
    });
  }
  rejectUnexpectedFields(
    `get_relations(person, ${args.kind})`,
    { episode_type: args.episode_type },
    '人物关联查询支持 filter_role、subject_type、limit、offset。'
  );
  return args.kind === 'subjects'
    ? handleGetPersonSubjects(
        client,
        {
          person_id: args.source_id,
          subject_type: args.subject_type,
          staff: args.filter_role,
          limit: args.limit,
          offset: args.offset
        },
        signal
      )
    : handleGetPersonCharacters(
        client,
        {
          person_id: args.source_id,
          subject_type: args.subject_type,
          staff: args.filter_role,
          limit: args.limit,
          offset: args.offset
        },
        signal
      );
}

async function handleGetSubjectRelations(
  client: BangumiClient,
  args: { subject_id: number; relation?: string | undefined; limit: number; offset: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_relations'>> {
  const raw = asArray(await client.v0(`/v0/subjects/${args.subject_id}/subjects`, { signal }));
  let items = raw.map(item => formatSubjectSummary(item));
  if (args.relation) {
    const needle = args.relation.trim();
    items = items.filter(
      item => typeof item.relation === 'string' && item.relation.includes(needle)
    );
  }
  const total = items.length;
  const pageData = items.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'subject_relations',
    subjectId: args.subject_id,
    data: pageData,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: pageData.length,
      totalKind: 'exact'
    })
  };
}

async function handleGetSubjectCharacters(
  client: BangumiClient,
  args: { subject_id: number; relation?: string | undefined; limit: number; offset: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_characters'>> {
  const raw = asArray(await client.v0(`/v0/subjects/${args.subject_id}/characters`, { signal }));
  let items: SubjectCharacter[] = raw.map(entry => {
    const row = asRecord(entry);
    const id = typeof row.id === 'number' ? row.id : null;
    const actors = asArray(row.actors).map(actor => formatPersonSummary(actor));
    const image = imageUrlOf(row.images);
    return {
      id,
      name: typeof row.name === 'string' ? row.name : '',
      type: typeof row.type === 'number' ? row.type : null,
      relation: typeof row.relation === 'string' ? row.relation : null,
      ...(image !== null ? { image } : {}),
      actors,
      url: id !== null ? `https://bgm.tv/character/${id}` : null
    };
  });
  if (args.relation) {
    const needle = args.relation.trim();
    items = items.filter(
      item => typeof item.relation === 'string' && item.relation.includes(needle)
    );
  }
  const total = items.length;
  const pageData = items.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'subject_characters',
    subjectId: args.subject_id,
    data: pageData,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: pageData.length,
      totalKind: 'exact'
    })
  };
}

async function handleGetSubjectPersons(
  client: BangumiClient,
  args: { subject_id: number; relation?: string | undefined; limit: number; offset: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_persons'>> {
  const raw = asArray(await client.v0(`/v0/subjects/${args.subject_id}/persons`, { signal }));
  let items: (PersonSummary & { eps?: string })[] = raw.map(entry => {
    const row = asRecord(entry);
    return {
      ...formatPersonSummary(row),
      ...(typeof row.eps === 'string' && row.eps ? { eps: row.eps } : {})
    };
  });
  if (args.relation) {
    const needle = args.relation.trim();
    items = items.filter(
      item => typeof item.relation === 'string' && item.relation.includes(needle)
    );
  }
  const total = items.length;
  const pageData = items.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'subject_persons',
    subjectId: args.subject_id,
    data: pageData,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: pageData.length,
      totalKind: 'exact'
    })
  };
}

async function handleGetEpisodes(
  client: BangumiClient,
  args: {
    subject_id: number;
    episode_type?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'episodes'>> {
  const raw = asRecord(
    await client.v0('/v0/episodes', {
      query: {
        subject_id: args.subject_id,
        type: args.episode_type,
        limit: args.limit,
        offset: args.offset
      },
      signal
    })
  );
  const data = asArray(raw.data).map(item => formatEpisode(item));
  const total = typeof raw.total === 'number' ? raw.total : null;
  return {
    kind: 'episodes',
    subjectId: args.subject_id,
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

async function handleGetPersonSubjects(
  client: BangumiClient,
  args: {
    person_id: number;
    subject_type?: 1 | 2 | 3 | 4 | 6 | undefined;
    staff?: string | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'person_subjects'>> {
  const raw = asArray(await client.v0(`/v0/persons/${args.person_id}/subjects`, { signal }));
  let items = raw.map(entry => formatSubjectSummary(entry));
  if (args.subject_type !== undefined) {
    items = items.filter(item => item.type === args.subject_type);
  }
  if (args.staff) {
    const needle = args.staff.trim();
    items = items.filter(item => typeof item.staff === 'string' && item.staff.includes(needle));
  }
  const total = items.length;
  const pageData = items.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'person_subjects',
    personId: args.person_id,
    data: pageData,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: pageData.length,
      totalKind: 'exact'
    })
  };
}

async function handleGetPersonCharacters(
  client: BangumiClient,
  args: {
    person_id: number;
    subject_type?: 1 | 2 | 3 | 4 | 6 | undefined;
    staff?: string | undefined;
    limit: number;
    offset: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'person_characters'>> {
  const raw = asArray(await client.v0(`/v0/persons/${args.person_id}/characters`, { signal }));
  let items: PersonCharacter[] = raw.map(entry => {
    const row = asRecord(entry);
    const charId = typeof row.id === 'number' ? row.id : null;
    const subjectId = typeof row.subject_id === 'number' ? row.subject_id : null;
    const subjectType = typeof row.subject_type === 'number' ? row.subject_type : null;
    const characterImage = imageUrlOf(row.images);
    return {
      character: {
        id: charId,
        name: typeof row.name === 'string' ? row.name : '',
        type: typeof row.type === 'number' ? row.type : null,
        ...(characterImage !== null ? { image: characterImage } : {}),
        url: charId !== null ? `https://bgm.tv/character/${charId}` : null
      },
      subject: {
        id: subjectId,
        type: subjectType,
        typeLabel: subjectType !== null ? (SUBJECT_TYPE_LABELS[subjectType] ?? null) : null,
        name: typeof row.subject_name === 'string' ? row.subject_name : '',
        nameCn:
          typeof row.subject_name_cn === 'string' && row.subject_name_cn
            ? row.subject_name_cn
            : null,
        url: subjectId !== null ? `https://bgm.tv/subject/${subjectId}` : null
      },
      staff: typeof row.staff === 'string' && row.staff ? row.staff : null
    };
  });
  if (args.subject_type !== undefined) {
    items = items.filter(item => item.subject.type === args.subject_type);
  }
  if (args.staff) {
    const needle = args.staff.trim();
    items = items.filter(item => typeof item.staff === 'string' && item.staff.includes(needle));
  }
  const total = items.length;
  const pageData = items.slice(args.offset, args.offset + args.limit);
  return {
    kind: 'person_characters',
    personId: args.person_id,
    data: pageData,
    page: buildPageMeta({
      total,
      limit: args.limit,
      offset: args.offset,
      returnedCount: pageData.length,
      totalKind: 'exact'
    })
  };
}
