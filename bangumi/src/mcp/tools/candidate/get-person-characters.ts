/**
 * get_person_characters 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, id, relationPage } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'get_person_characters',
  description: "分页查询结构化关联资料，返回本页和真实总数。",
  inputSchema: closed({ person_id: id, ...relationPage }, ["person_id"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  args.result_mode === 'candidates'
    ? ctx.personCandidates.execute(args, ctx.candidateBinding(context, typeof args.merge_ref === 'string' ? args.merge_ref : undefined), context, signal)
    : ctx.personCharacterPage(args, context, signal);
