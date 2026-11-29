/**
 * get_subject_comments 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, included, integer, pagination } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'get_subject_comments',
  description: "分页读取条目公开吐槽；默认只有身份、作者、评分等元数据，include=[excerpt]取原文节选，include=[content]取每条最多500字符的正文片段；长文本用contentRef续读。",
  inputSchema: closed({ subject_id: integer(1), ...pagination(), include: included(['excerpt', 'content'], true) }, ['subject_id']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_subject_comments', ctx, args, context, signal);
