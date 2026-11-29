/**
 * get_subject_topic_replies 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, COMMUNITY_SNAPSHOT_REF_PATTERN, included, integer, pagination, ref } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

const inputSchema = closed({ subject_id: integer(1), topic_id: integer(1), ...pagination(), snapshot_ref: ref(COMMUNITY_SNAPSHOT_REF_PATTERN), include: included(['excerpt', 'content'], true) }, ['subject_id', 'topic_id']);
inputSchema.if = { properties: { offset: integer(1) }, required: ['offset'] };
inputSchema.then = { properties: { snapshot_ref: ref(COMMUNITY_SNAPSHOT_REF_PATTERN) }, required: ['snapshot_ref'] };

export const definition = readTool({
  name: 'get_subject_topic_replies',
  description: "分页读取指定条目的讨论回复，平铺保留父子关系；默认无文字，include=[excerpt]取节选，include=[content]取最多500字符片段。offset>0须传上一页snapshotRef。",
  inputSchema,
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_subject_topic_replies', ctx, args, context, signal);
