/**
 * get_subject_image 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, enumeration, id } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { browseSourceWindow } from '../../contract/subject/subject-output.js';
import { requireBrowseCoverage, searchFilter } from '../../catalog/search-capabilities.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_subject_image',
  description: "取得作品图片地址。",
  inputSchema: closed({
      subject_id: id,
      image_type: enumeration(
        ["large", "common", "medium", "small", "grid"],
        "string",
        { default: "large" },
      ),
    }, ["subject_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const subjectId = Number(args.subject_id);
  const response = obj(await ctx.readResource(`/v0/subjects/${subjectId}/image`, { query: { type: args.image_type } }, context, signal));
  return { id: subjectId, image_type: args.image_type, url: response.Location };
};
