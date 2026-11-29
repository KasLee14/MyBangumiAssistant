/**
 * refine_subject_candidates 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { refineCandidateInputSchema } from '../../contract/candidate/candidate-contract.js';
import { readTool } from '../tool-kit.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'refine_subject_candidates',
  description: "筛选已有作品候选或读取更多字段。filter执行事实条件，fields从缓存或固定资源补取并只返回所需资料；未知条件保留pending。collection_ref可复用收藏证据，filter.subject_ids可选择本集合成员。分页用continue_subject_query。",
  inputSchema: refineCandidateInputSchema,
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  ctx.refineCandidates(args, context, signal);
