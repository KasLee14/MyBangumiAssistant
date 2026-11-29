/**
 * browse_subjects 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, BROWSE_CATEGORIES, browseCommon, categoryDescriptions, closed, enumeration, subjectType, text } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

const inputSchema = closed({
      subject_type: subjectType,
      cat: enumeration([...new Set(Object.values(BROWSE_CATEGORIES).flat())]),
      series: {
        ...boolean,
        description: "仅书籍；其他媒体必须省略，包括false。",
      },
      platform: text(100, 1, {
        description: "仅游戏平台；动画TV/OVA用cat，不能传platform。",
      }),
      ...browseCommon,
    }, ["subject_type"]);
inputSchema.oneOf = Object.entries(BROWSE_CATEGORIES).map(
    ([type, categories]) => ({
      type: "object",
      properties: {
        subject_type: { type: "integer", const: Number(type) },
        cat: enumeration(categories, "integer", {
          description: categoryDescriptions[Number(type)],
        }),
        ...browseCommon,
        ...(type === "1" ? { series: boolean } : {}),
        ...(type === "4" ? { platform: text(100, 1) } : {}),
      },
      required: ["subject_type"],
      additionalProperties: false,
    }),
  );

export const definition = readTool({
  name: 'browse_subjects',
  description: "按媒体、作品形式、日期浏览；cat不是题材标签。年月按dateEvidence精度核实，date缺失时可用固定infobox日期字段，不补造具体日。日期筛选证据不足的条目列入filterCoverage.unknownDateSubjectIds；complete仅表示当前来源窗口日期核实无缺口，不代表全站完整。按page.nextOffset续页，不能按过滤后条数推进。默认公共SFW，浏览源不覆盖R18；显式nsfw=account也保留SFW结果并报告缺口，补充NSFW须选支持账户范围的来源。sort=date日期、rank排名，与搜索排序枚举不同。未指定TV时不自动添加cat=1。返回覆盖限制见accessContext.queryCoverage。series仅书籍可提供（false也一样），platform仅游戏可提供。标签和评分条件使用search_subjects。",
  inputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  requireBrowseCoverage(args.nsfw, context, !context.account || args.platform !== undefined);
  return browseSourceWindow(await ctx.readResource('/v0/subjects', { query: compact({ type: args.subject_type, cat: args.cat, series: args.series, platform: args.platform, sort: args.sort, year: args.year, month: args.month, limit: Number(args.limit ?? 30), offset: Number(args.offset ?? 0) }) }, context, signal), args);
};
