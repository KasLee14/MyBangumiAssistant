/**
 * get_blog_comments 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, COMMUNITY_SNAPSHOT_REF_PATTERN, included, integer, pagination, ref } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

const inputSchema = closed({ blog_id: integer(1), ...pagination(), snapshot_ref: ref(COMMUNITY_SNAPSHOT_REF_PATTERN), include: included(['excerpt', 'content'], true) }, ['blog_id']);
inputSchema.if = { properties: { offset: integer(1) }, required: ['offset'] };
inputSchema.then = { properties: { snapshot_ref: ref(COMMUNITY_SNAPSHOT_REF_PATTERN) }, required: ['snapshot_ref'] };

export const definition = readTool({
  name: 'get_blog_comments',
  description: "分页读取公开日志评论和回复，平铺保留父子关系；默认无文字，include=[excerpt]取节选，include=[content]取最多500字符片段。宿主分页offset>0须传上一页snapshotRef，快照过期不能静默重建。",
  inputSchema,
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('get_blog_comments', ctx, args, context, signal);
