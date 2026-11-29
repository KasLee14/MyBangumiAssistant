/**
 * read_community_content 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, COMMUNITY_CONTENT_REF_PATTERN, integer, ref } from './lib/community-kit.js';
import { readTool, type ToolExecute } from '../tool-kit.js';
import { communityExecute } from './lib/community-execute.js';

export const definition = readTool({
  name: 'read_community_content',
  description: "续读宿主正文快照，不发起网络请求。content_ref来自此前明确请求正文的结果；offset及limit按规范化文本Unicode字符计算，正文完整性与列表完整性分开。",
  inputSchema: closed({ content_ref: ref(COMMUNITY_CONTENT_REF_PATTERN), offset: integer(0, Number.MAX_SAFE_INTEGER, { default: 0 }), limit: integer(1, 5000, { default: 5000 }) }, ['content_ref']),
});

export const execute: ToolExecute = async (ctx, args, context, signal) =>
  communityExecute('read_community_content', ctx, args, context, signal);
