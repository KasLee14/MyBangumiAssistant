/**
 * resolve_age 输入契约
 *
 * 职责：声明 AGE 自动匹配、手动搜索与选中解析三种模式。
 * 边界：只接收作品标识与关键词，不接受任意网址。
 */
import * as z from 'zod';

export const schema = {
  mode: z
    .enum(['auto', 'search', 'select'])
    .describe('auto 按作品名自动匹配；search 只返回候选；select 解析选定 AGE 条目'),
  bgmId: z.number().int().min(1).max(10_000_000).describe('Bangumi 条目 ID'),
  nameCn: z.string().max(200).optional().describe('auto 模式：中文名，可空'),
  name: z.string().max(200).optional().describe('auto 模式：原名，可空'),
  year: z.number().int().min(1900).max(2100).optional().describe('auto 模式：首播年份'),
  keyword: z.string().max(200).optional().describe('search 模式：搜索关键词'),
  ageId: z.string().max(20).optional().describe('select 模式：AGE 条目 ID（数字）')
} as const;
