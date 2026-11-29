/**
 * get_subject_topic_details 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, included, integer, pagination } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'get_subject_topic_details',
  description: "读取指定条目的公开讨论主帖，核实topicId所属subjectId；默认无正文，include=[content]取最多5000字符首段。不会附带回复。",
  inputSchema: closed({ subject_id: integer(1), topic_id: integer(1), include: included(['content'], true) }, ['subject_id', 'topic_id']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_subject_topic_details', ctx, args, context, signal);
