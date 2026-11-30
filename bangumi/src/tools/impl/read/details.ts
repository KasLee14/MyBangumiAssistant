/**
 * get_details 工具
 *
 * 职责：按实体与 ID 读详情；契约、include 校验与分派都在这里。
 * 边界：HTTP 与字段投影在 utils/bangumi；这里只决定读哪个实体。
 */
import type { JsonRecord, BangumiClient } from '../../../utils/bangumi/index.js';
import { BangumiError } from '../../../utils/bangumi/index.js';
import { formatSubjectDetails, formatEpisode, formatPersonDetails, formatCharacterDetails } from '../../../utils/bangumi/index.js';
import * as z from 'zod';
import { defineTool } from '../../lib/contract.js';

const schema = {
  entity: z.enum(['subject', 'person', 'character', 'episode']).describe('实体类型'),
  id: z.number().int().min(1).describe('Bangumi 实体 ID（须先通过查询确认，禁止编造）'),
  include: z
    .array(z.enum(['summary', 'infobox', 'tagStats', 'ratingDistribution']))
    .optional()
    .describe(
      '按需返回的详细字段组，默认 ["summary"]：subject 支持全部 4 项；person/character 支持 summary、infobox；episode 支持 summary（对应单集简介）或空数组',
    ),
  max_text_chars: z.number().int().min(100).max(10000).default(1500).describe('简介/描述最大字符数，默认 1500'),
} as const;

export const detailsTool = defineTool({
  name: 'get_details',
  description:
    '按实体类型和明确 ID 读取详细资料：支持作品（subject）、人物/公司（person）、角色（character）与单章节（episode）。',
  presentation: { title: '读取详情', family: 'detail', summaryKeys: ['entity'] },
  input: schema,
  async execute(client, args, signal) {
    const include = args.include ?? ['summary'];
    if (args.entity === 'subject') {
      return handleGetSubject(client, { subject_id: args.id, include, max_summary_chars: args.max_text_chars }, signal);
    }
    if (args.entity === 'person' || args.entity === 'character') {
      const unsupported = include.filter((item) => item !== 'summary' && item !== 'infobox');
      if (unsupported.length > 0) {
        throw new BangumiError('INVALID_INPUT', `get_details(entity="${args.entity}") 的 include 不支持：${unsupported.join(', ')}。`, {
          hint: 'person 与 character 仅支持 include 中的 "summary" 与 "infobox"。',
        });
      }
      const filtered = include as ('summary' | 'infobox')[];
      return args.entity === 'person'
        ? handleGetPerson(client, { person_id: args.id, include: filtered, max_summary_chars: args.max_text_chars }, signal)
        : handleGetCharacter(
            client,
            { character_id: args.id, include: filtered, max_summary_chars: args.max_text_chars },
            signal,
          );
    }
    const unsupported = include.filter((item) => item !== 'summary');
    if (unsupported.length > 0) {
      throw new BangumiError('INVALID_INPUT', `get_details(entity="episode") 的 include 不支持：${unsupported.join(', ')}。`, {
        hint: 'episode 仅支持 include=["summary"]（返回单集简介）或 include=[]。',
      });
    }
    return handleGetEpisode(
      client,
      {
        episode_id: args.id,
        include_description: include.includes('summary'),
        max_description_chars: args.max_text_chars,
      },
      signal,
    );
  },
});

export async function handleGetSubject(
  client: BangumiClient,
  args: {
    subject_id: number;
    include: ('summary' | 'infobox' | 'tagStats' | 'ratingDistribution')[];
    max_summary_chars: number;
  },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = await client.v0(`/v0/subjects/${args.subject_id}`, { signal });
  const includeSet = new Set(args.include);
  return {
    kind: 'subject_details',
    included: [...includeSet],
    data: formatSubjectDetails(raw, {
      includeSummary: includeSet.has('summary'),
      includeInfobox: includeSet.has('infobox'),
      includeTagStats: includeSet.has('tagStats'),
      includeRatingDistribution: includeSet.has('ratingDistribution'),
      maxSummaryChars: args.max_summary_chars,
    }),
  };
}

export async function handleGetPerson(
  client: BangumiClient,
  args: { person_id: number; include: ('summary' | 'infobox')[]; max_summary_chars: number },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = await client.v0(`/v0/persons/${args.person_id}`, { signal });
  const includeSet = new Set(args.include);
  return {
    kind: 'person_details',
    included: [...includeSet],
    data: formatPersonDetails(raw, {
      includeSummary: includeSet.has('summary'),
      includeInfobox: includeSet.has('infobox'),
      maxSummaryChars: args.max_summary_chars,
    }),
  };
}

export async function handleGetCharacter(
  client: BangumiClient,
  args: { character_id: number; include: ('summary' | 'infobox')[]; max_summary_chars: number },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = await client.v0(`/v0/characters/${args.character_id}`, { signal });
  const includeSet = new Set(args.include);
  return {
    kind: 'character_details',
    included: [...includeSet],
    data: formatCharacterDetails(raw, {
      includeSummary: includeSet.has('summary'),
      includeInfobox: includeSet.has('infobox'),
      maxSummaryChars: args.max_summary_chars,
    }),
  };
}

export async function handleGetEpisode(
  client: BangumiClient,
  args: { episode_id: number; include_description: boolean; max_description_chars: number },
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const raw = await client.v0(`/v0/episodes/${args.episode_id}`, { signal });
  return {
    kind: 'episode_details',
    data: formatEpisode(raw, {
      includeDescription: args.include_description,
      maxDescChars: args.max_description_chars,
    }),
  };
}
