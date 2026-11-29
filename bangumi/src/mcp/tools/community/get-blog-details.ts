/**
 * get_blog_details 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, included, integer, pagination } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'get_blog_details',
  description: "读取公开日志基本信息；默认不含正文，include=[content]取最多5000字符的首段正文，未完整时通过contentRef继续读取。",
  inputSchema: closed({ blog_id: integer(1), include: included(['content'], true) }, ['blog_id']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_blog_details', ctx, args, context, signal);
