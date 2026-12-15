/**
 * get_releases 输入契约
 *
 * 职责：声明作品标识、集数、偏好条件与返回条数。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  bgmId: z
    .number()
    .int()
    .min(1)
    .max(10_000_000)
    .describe('Bangumi 条目 ID；只有番名时先 search_subjects 确认，重名或分季不明先让用户选择'),
  episode: z
    .number()
    .int()
    .min(1)
    .max(9999)
    .optional()
    .describe('只返回指定集数的版本；不传则返回全部可见集数'),
  groupName: z
    .string()
    .max(200)
    .optional()
    .describe('优先字幕组名；只影响排序与 preferred 标记，不排除其他版本'),
  resolution: z
    .string()
    .max(40)
    .optional()
    .describe('优先分辨率，例如 1080p；只影响排序与 preferred 标记'),
  language: z
    .string()
    .max(40)
    .optional()
    .describe('优先字幕语言，例如 简中、繁中；只影响排序与 preferred 标记'),
  subtitle: z
    .enum(['EXTERNAL', 'INTERNAL', 'EMBEDDED', 'NONE'])
    .optional()
    .describe('优先字幕类型；只影响排序与 preferred 标记'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(30)
    .describe('最多返回的资源版本数（1-100，默认 30）')
} as const;
