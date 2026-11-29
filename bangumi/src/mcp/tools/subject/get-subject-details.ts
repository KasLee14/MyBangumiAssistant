/**
 * get_subject_details 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from '../../catalog/schema-kit.js';
import { SUBJECT_INCLUDES } from '../../contract/subject/subject-output.js';
import { canonicalSubject } from './lib/canonical.js';
import { readTool, type ToolExecute } from '../tool-kit.js';

/** 入口实现：读取作品详情并规范化为作品摘要。 */
export const execute: ToolExecute = async (ctx, args, context, signal) =>
  canonicalSubject(await ctx.readResource(`/v0/subjects/${Number(args.subject_id)}`, {}, context, signal));

export const definition = readTool({
  name: 'get_subject_details',
  description: "读取作品基本资料；默认include=[summary]取得简介，include=[]只取基本字段。infobox/tagStats/ratingDistribution按需显式请求；列表不带简介，标签只代表接口实际提供的线索。",
  inputSchema: closed({
      subject_id: id,
      include: {
        type: "array",
        maxItems: 4,
        uniqueItems: true,
        items: { type: "string", enum: [...SUBJECT_INCLUDES] },
        default: ["summary"],
      },
    }, ["subject_id"]),
});
