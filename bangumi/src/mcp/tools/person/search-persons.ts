/**
 * search_persons 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, enumeration, page, text } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { obj, compact } from '../../contract/value.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'search_persons',
  description: "搜索人物或组织，支持职业筛选。",
  inputSchema: closed({
      keyword: text(300, 1),
      ...page,
      career_filter: {
        type: "array",
        minItems: 1,
        maxItems: 7,
        uniqueItems: true,
        items: enumeration(
          [
            "producer",
            "mangaka",
            "artist",
            "seiyu",
            "writer",
            "illustrator",
            "actor",
          ],
          "string",
        ),
      },
    }, ["keyword"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const body = compact({ keyword: args.keyword, sort: args.sort, filter: compact({ career: args.career_filter }) });
  return ctx.searchPage('search_persons', args, body, context, signal);
};
