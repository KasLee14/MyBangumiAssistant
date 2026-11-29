/**
 * read_cached_resource 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { cachedResourceInputSchema } from '../../contract/resource/resource-contract.js';
import { readTool } from '../tool-kit.js';

export const definition = readTool({
  name: 'read_cached_resource',
  description: "仅从当前读取轮次缓存读取已声明字段，不发API请求；resource_ref来自前次工具，keys筛本引用成员，range按Unicode字符或数组成员分段。缺失字段返回状态；reference视图没有成员窗口时，沿原resultRef/candidateRef用refine_subject_candidates(hydrate_fields:false)读取已知事实，不把空窗口当字段已知。",
  inputSchema: cachedResourceInputSchema,
});
