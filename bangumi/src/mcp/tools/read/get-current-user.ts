/**
 * get_current_user 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { boolean, closed } from '../../catalog/schema-kit.js';
import { accountReadTool } from '../tool-kit.js';
import { AppError } from '../../../support/errors.js';
import { obj, compact } from '../../contract/value.js';
import { canonicalCollection, canonicalEpisode, canonicalIndex, canonicalRelated } from '../subject/lib/canonical.js';
import { publicCall, resolveUsername } from './lib/read-helpers.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = accountReadTool({
  name: 'get_current_user',
  description: "在线核实当前账户；check_nsfw默认false，仅用户明确要求检查NSFW状态时设true核实显示偏好和实际权限。accessContext.nsfw.state为enabled/disabled/unknown/not_checked，preference与allowed分别报告，不能由条目标签或404猜测开关。",
  inputSchema: closed({ check_nsfw: { ...boolean, default: false } }, []),
});


export const execute: ToolExecute = async (_ctx, _args, context) => {
  if (!context.account) throw new AppError('BGM_AUTH_REQUIRED', '请先登录后核实当前账户与NSFW权限。');
  return context.account;
};
