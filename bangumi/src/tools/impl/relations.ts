/**
 * get_relations 工具
 *
 * 职责：沿作品或人物查关联列表；契约、kind 与源类型的互斥校验、分派都在这里。
 * 边界：HTTP 与字段投影在 utils/bangumi；这里只决定读哪类关联。
 */
import * as z from 'zod';
import { BangumiError } from '../../utils/bangumi/errors.js';
import {
  handleGetEpisodes,
  handleGetPersonCharacters,
  handleGetPersonSubjects,
  handleGetSubjectCharacters,
  handleGetSubjectPersons,
  handleGetSubjectRelations,
} from '../../utils/bangumi/handlers.js';
import { defineTool, rejectUnexpectedFields, SUBJECT_TYPE } from '../lib/contract.js';

const schema = {
  source_type: z.enum(['subject', 'person']).describe('源实体类型：subject 或 person'),
  source_id: z.number().int().min(1).describe('源实体 ID'),
  kind: z
    .enum(['relations', 'characters', 'persons', 'episodes', 'subjects'])
    .describe('关系列表类型：subject 可选 relations/characters/persons/episodes；person 可选 subjects/characters'),
  filter_role: z
    .string()
    .max(50)
    .optional()
    .describe('可选，按关系/职位/角色定位过滤（如 "续集"、"主角"、"导演"、"动画制作"；kind=episodes 不可用）'),
  subject_type: SUBJECT_TYPE.optional().describe('仅 source_type=person 时可用：按作品类型筛选'),
  episode_type: z
    .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])
    .optional()
    .describe('仅 source_type=subject 且 kind=episodes 可用：0正片/1SP/2OP/3ED/4预告/5MAD/6其他'),
  limit: z.number().int().min(1).max(100).default(30).describe('每页条数（1-100，默认 30）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
} as const;

export const relationsTool = defineTool({
  name: 'get_relations',
  description:
    '沿作品或人物查询关联列表。source_type="subject" 时 kind 可选 relations(关联作品)/characters(角色与声优)/persons(制作人员Staff)/episodes(章节列表)；source_type="person" 时 kind 可选 subjects(参与制作作品)/characters(配音/出演角色)。',
  presentation: { title: '读取关联', family: 'list', summaryKeys: ['kind'] },
  input: schema,
  async execute(client, args, signal) {
    if (args.source_type === 'subject') {
      if (args.kind === 'subjects') {
        throw new BangumiError('INVALID_INPUT', 'source_type="subject" 不支持 kind="subjects"。', {
          hint: '查作品的关联作品请使用 kind="relations"。',
        });
      }
      if (args.kind === 'episodes') {
        rejectUnexpectedFields(
          'get_relations(subject, episodes)',
          { filter_role: args.filter_role, subject_type: args.subject_type },
          '查章节列表仅支持 episode_type、limit、offset。',
        );
        return handleGetEpisodes(
          client,
          { subject_id: args.source_id, episode_type: args.episode_type, limit: args.limit, offset: args.offset },
          signal,
        );
      }
      rejectUnexpectedFields(
        `get_relations(subject, ${args.kind})`,
        { subject_type: args.subject_type, episode_type: args.episode_type },
        '作品关联/角色/制作人员查询支持 filter_role、limit、offset。',
      );
      if (args.kind === 'relations') {
        return handleGetSubjectRelations(
          client,
          { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
          signal,
        );
      }
      if (args.kind === 'characters') {
        return handleGetSubjectCharacters(
          client,
          { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
          signal,
        );
      }
      return handleGetSubjectPersons(
        client,
        { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
        signal,
      );
    }
    if (args.kind !== 'subjects' && args.kind !== 'characters') {
      throw new BangumiError('INVALID_INPUT', `source_type="person" 不支持 kind="${args.kind}"。`, {
        hint: '人物查询仅支持 kind="subjects"（制作参与作品）或 kind="characters"（配音/出演角色）。',
      });
    }
    rejectUnexpectedFields(
      `get_relations(person, ${args.kind})`,
      { episode_type: args.episode_type },
      '人物关联查询支持 filter_role、subject_type、limit、offset。',
    );
    return args.kind === 'subjects'
      ? handleGetPersonSubjects(
          client,
          { person_id: args.source_id, subject_type: args.subject_type, staff: args.filter_role, limit: args.limit, offset: args.offset },
          signal,
        )
      : handleGetPersonCharacters(
          client,
          { person_id: args.source_id, subject_type: args.subject_type, staff: args.filter_role, limit: args.limit, offset: args.offset },
          signal,
        );
  },
});
