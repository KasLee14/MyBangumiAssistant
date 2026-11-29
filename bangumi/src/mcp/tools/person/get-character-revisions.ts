/**
 * get_character_revisions 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, page } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { obj, compact } from '../../contract/value.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_character_revisions',
  description: "分页查询公开编辑历史。",
  inputSchema: closed({ character_id: id, ...page }, ["character_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.readResource('/v0/revisions/characters', { query: { character_id: args.character_id, limit: Number(args.limit ?? 30), offset: Number(args.offset ?? 0) } }, context, signal);
