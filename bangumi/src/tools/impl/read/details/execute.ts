/**
 * get_details 执行
 *
 * 职责：按实体校验 include 支持范围并分派到四个详情读取。
 * 边界：参数已由 schema 解析；HTTP 与字段投影在 utils/bangumi。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import {
  BangumiError,
  formatCharacterDetails,
  formatEpisode,
  formatPersonDetails,
  formatSubjectDetails
} from '../../../../utils/bangumi/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<
  | ToolResultOf<'subject_details'>
  | ToolResultOf<'person_details'>
  | ToolResultOf<'character_details'>
  | ToolResultOf<'episode_details'>
> {
  const include = args.include ?? ['summary'];
  if (args.entity === 'subject') {
    return handleGetSubject(
      client,
      { subject_id: args.id, include, max_summary_chars: args.max_text_chars },
      signal
    );
  }
  if (args.entity === 'person' || args.entity === 'character') {
    const unsupported = include.filter(item => item !== 'summary' && item !== 'infobox');
    if (unsupported.length > 0) {
      throw new BangumiError(
        'INVALID_INPUT',
        `get_details(entity="${args.entity}") 的 include 不支持：${unsupported.join(', ')}。`,
        {
          hint: 'person 与 character 仅支持 include 中的 "summary" 与 "infobox"。'
        }
      );
    }
    const filtered = include as ('summary' | 'infobox')[];
    return args.entity === 'person'
      ? handleGetPerson(
          client,
          { person_id: args.id, include: filtered, max_summary_chars: args.max_text_chars },
          signal
        )
      : handleGetCharacter(
          client,
          { character_id: args.id, include: filtered, max_summary_chars: args.max_text_chars },
          signal
        );
  }
  const unsupported = include.filter(item => item !== 'summary');
  if (unsupported.length > 0) {
    throw new BangumiError(
      'INVALID_INPUT',
      `get_details(entity="episode") 的 include 不支持：${unsupported.join(', ')}。`,
      {
        hint: 'episode 仅支持 include=["summary"]（返回单集简介）或 include=[]。'
      }
    );
  }
  return handleGetEpisode(
    client,
    {
      episode_id: args.id,
      include_description: include.includes('summary'),
      max_description_chars: args.max_text_chars
    },
    signal
  );
}

async function handleGetSubject(
  client: BangumiClient,
  args: {
    subject_id: number;
    include: ('summary' | 'infobox' | 'tagStats' | 'ratingDistribution')[];
    max_summary_chars: number;
  },
  signal?: AbortSignal
): Promise<ToolResultOf<'subject_details'>> {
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
      maxSummaryChars: args.max_summary_chars
    })
  };
}

async function handleGetPerson(
  client: BangumiClient,
  args: { person_id: number; include: ('summary' | 'infobox')[]; max_summary_chars: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'person_details'>> {
  const raw = await client.v0(`/v0/persons/${args.person_id}`, { signal });
  const includeSet = new Set(args.include);
  return {
    kind: 'person_details',
    included: [...includeSet],
    data: formatPersonDetails(raw, {
      includeSummary: includeSet.has('summary'),
      includeInfobox: includeSet.has('infobox'),
      maxSummaryChars: args.max_summary_chars
    })
  };
}

async function handleGetCharacter(
  client: BangumiClient,
  args: { character_id: number; include: ('summary' | 'infobox')[]; max_summary_chars: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'character_details'>> {
  const raw = await client.v0(`/v0/characters/${args.character_id}`, { signal });
  const includeSet = new Set(args.include);
  return {
    kind: 'character_details',
    included: [...includeSet],
    data: formatCharacterDetails(raw, {
      includeSummary: includeSet.has('summary'),
      includeInfobox: includeSet.has('infobox'),
      maxSummaryChars: args.max_summary_chars
    })
  };
}

async function handleGetEpisode(
  client: BangumiClient,
  args: { episode_id: number; include_description: boolean; max_description_chars: number },
  signal?: AbortSignal
): Promise<ToolResultOf<'episode_details'>> {
  const raw = await client.v0(`/v0/episodes/${args.episode_id}`, { signal });
  return {
    kind: 'episode_details',
    data: formatEpisode(raw, {
      includeDescription: args.include_description,
      maxDescChars: args.max_description_chars
    })
  };
}
