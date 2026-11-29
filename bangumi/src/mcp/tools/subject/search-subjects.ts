/**
 * search_subjects 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, dateRange, enumeration, nsfwScope, page, range, subjectType, tags, text } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'search_subjects',
  description: "搜索五类作品。keyword仅作文字检索，题材用filter.tag/meta_tags、评分范围用filter.rating；不同条件为且。默认公共v0/SFW，明确需要NSFW时filter.nsfw=account补充账户源，日期、小数评分、评分人数等不可靠组合报能力不足。可保留硬条件继续SFW并说明缺口。总数为估计，page.complete只表示源内分页耗尽，完整覆盖须结合accessContext.queryCoverage。sort只改变排序。",
  inputSchema: closed({
      keyword: text(300, 0, {
        description:
          "文字关键词，不是标签条件；只按结构化filter筛选时填空字符串，不能用拼接题材词替代filter。空关键词必须提供有效filter。",
      }),
      subject_type: subjectType,
      filter: {
        type: "object",
        properties: {
          tag: tags,
          meta_tags: {
            ...tags,
            description: "网站公共标签，多值为且，可用-标签排除。",
          },
          rating: range("number", 0, 10),
          rating_count: range("integer", 0, Number.MAX_SAFE_INTEGER),
          rank: range("integer", 1, Number.MAX_SAFE_INTEGER),
          air_date: dateRange,
          nsfw: nsfwScope,
        },
        minProperties: 1,
        additionalProperties: false,
      },
      sort: enumeration(["match", "heat", "rank", "score"], "string", {
        default: "match",
        description:
          "match匹配、heat收藏人数、rank排名、score评分；不按基准分差排序。",
      }),
      ...page,
    }, ["keyword"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const body = compact({ keyword: args.keyword, sort: args.sort, filter: searchFilter(args) });
  return ctx.searchPage('search_subjects', args, body, context, signal);
};
