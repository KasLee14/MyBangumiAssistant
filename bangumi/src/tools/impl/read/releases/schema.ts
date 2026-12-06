/**
 * search_releases 输入契约
 *
 * 职责：声明蜜柑搜索的关键词与返回条数上限。
 * 边界：只放 zod 契约与字段说明，不含执行逻辑。
 */
import * as z from 'zod';

export const schema = {
  query: z
    .string()
    .min(1)
    .max(120)
    .describe('搜索关键词，建议用番名的中文译名或日文原名，例如「葬送的芙莉莲」'),
  limit: z.number().int().min(1).max(50).default(20).describe('最多返回的资源条数（1-50，默认 20）'),
} as const;
