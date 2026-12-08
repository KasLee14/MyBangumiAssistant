/**
 * get_relations 输入契约
 *
 * 职责：声明源实体、关系列表类型、过滤字段与分页。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

import { SUBJECT_TYPE } from '../../../lib/contract.js';

export const schema = {
  source_type: z.enum(['subject', 'person']).describe('源实体类型：subject 或 person'),
  source_id: z.number().int().min(1).describe('源实体 ID'),
  kind: z
    .enum(['relations', 'characters', 'persons', 'episodes', 'subjects'])
    .describe(
      '关系列表类型：subject 可选 relations/characters/persons/episodes；person 可选 subjects/characters'
    ),
  filter_role: z
    .string()
    .max(50)
    .optional()
    .describe(
      '可选，按关系/职位/角色定位过滤（如 "续集"、"主角"、"导演"、"动画制作"；kind=episodes 不可用）'
    ),
  subject_type: SUBJECT_TYPE.optional().describe('仅 source_type=person 时可用：按作品类型筛选'),
  episode_type: z
    .union([
      z.literal(0),
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6)
    ])
    .optional()
    .describe('仅 source_type=subject 且 kind=episodes 可用：0正片/1SP/2OP/3ED/4预告/5MAD/6其他'),
  limit: z.number().int().min(1).max(100).default(30).describe('每页条数（1-100，默认 30）'),
  offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0')
} as const;
