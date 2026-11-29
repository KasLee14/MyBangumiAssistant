/**
 * get_subject_topics 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, included, integer, pagination } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'get_subject_topics',
  description: "分页读取条目公开讨论主题元数据与来源链接，不展开主帖和回复正文。",
  inputSchema: closed({ subject_id: integer(1), ...pagination() }, ['subject_id']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_subject_topics', ctx, args, context, signal);
