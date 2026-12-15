/**
 * check_subscription 执行
 *
 * 职责：让共享服务立即检查一条订阅，可能按已保存规则提交下载。
 * 边界：不保存新规则；不删除文件；不改 Bangumi 账户。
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
  const view = await services.checkSubscription(args.bgmId);
  return { kind: 'subscription_check', bgmId: args.bgmId, ...view };
}
