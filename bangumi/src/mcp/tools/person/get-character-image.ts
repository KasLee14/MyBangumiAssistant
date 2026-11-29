/**
 * get_character_image 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, image } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import { obj, compact } from '../../contract/value.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_character_image',
  description: "获取图片地址。",
  inputSchema: closed({ character_id: id, image_type: image }, ["character_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) => {
  const entityId = Number(args.character_id);
  const response = obj(await ctx.readResource(`/v0/characters/${entityId}/image`, { query: { type: args.image_type } }, context, signal));
  return { id: entityId, image_type: args.image_type, url: response.Location };
};
