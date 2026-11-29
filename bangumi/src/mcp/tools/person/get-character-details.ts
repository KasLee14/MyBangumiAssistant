/**
 * get_character_details 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { obj, compact } from '../../contract/value.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_character_details',
  description: "获取角色详情。",
  inputSchema: closed({ character_id: id }, [
    "character_id",
  ]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.readResource(`/v0/characters/${Number(args.character_id)}`, {}, context, signal);
