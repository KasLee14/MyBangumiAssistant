/**
 * get_subscription_options 执行
 *
 * 职责：从共享服务读取当前可用的字幕组、分辨率、字幕类型与集数范围。
 * 边界：只读与规则编辑相关的选项，不保存任何规则。
 */
import type * as z from 'zod';

import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { requireServices } from '../../../lib/services.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  _client: unknown,
  args: Args,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = requireServices(deps);
  const view = await services.subscriptionOptions(args.bgmId);
  return { kind: 'subscription_options', ...view };
}
