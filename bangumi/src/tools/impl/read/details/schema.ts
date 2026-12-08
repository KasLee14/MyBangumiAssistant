/**
 * get_details 输入契约
 *
 * 职责：声明实体类型、ID、按需字段组与文本上限。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  entity: z.enum(['subject', 'person', 'character', 'episode']).describe('实体类型'),
  id: z.number().int().min(1).describe('Bangumi 实体 ID（须先通过查询确认，禁止编造）'),
  include: z
    .array(z.enum(['summary', 'infobox', 'tagStats', 'ratingDistribution']))
    .optional()
    .describe(
      '按需返回的详细字段组，默认 ["summary"]：subject 支持全部 4 项（summary 简介、infobox 制作信息与标签、tagStats 标签统计、ratingDistribution 评分分布）；person/character 支持 summary、infobox；episode 支持 summary（对应单集简介）或空数组'
    ),
  max_text_chars: z
    .number()
    .int()
    .min(100)
    .max(10000)
    .default(1500)
    .describe('简介/描述最大字符数，默认 1500')
} as const;
