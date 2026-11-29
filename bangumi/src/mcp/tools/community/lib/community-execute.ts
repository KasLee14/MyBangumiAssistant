/**
 * 社区工具入口
 *
 * 职责：调用社区读取器并附加当前访问上下文；缓存与响应校验仍由 service 统一处理。
 * 边界：不持有缓存、不做分页状态。
 */

import type { AccessContext } from '../../../contract/access-context.js';
import type { ObjectValue } from '../../../contract/value.js';
import type { ToolContext } from '../../tool-kit.js';

export async function communityExecute(name: string, ctx: ToolContext, args: ObjectValue, context: AccessContext, signal?: AbortSignal): Promise<ObjectValue> {
  const source = await ctx.community.call(name, args, signal, context);
  return { ...source, accessContext: context };
}
