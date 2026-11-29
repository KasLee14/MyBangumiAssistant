/**
 * get_subject_reviews 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, included, integer, pagination } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'get_subject_reviews',
  description: "分页读取条目关联日志；relationId与blogId分开，不能把关联ID当日志ID。默认只取元数据，include=[excerpt]取上游已有原文节选；不逐篇获取正文或评论。",
  inputSchema: closed({ subject_id: integer(1), ...pagination(5), include: included(['excerpt'], true) }, ['subject_id']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_subject_reviews', ctx, args, context, signal);
