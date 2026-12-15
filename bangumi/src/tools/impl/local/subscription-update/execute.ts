/**
 * update_subscription_rule 执行
 *
 * 职责：把用户确认过的规则交给共享服务保存，并返回实际检查结果。
 * 边界：只保存本机规则；不修改 Bangumi 账户，不绕过页面删除文件。
 */
import type * as z from 'zod';

import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { requireServices } from '../../../lib/services.js';
import { ruleFromArgs } from '../../../lib/subscription.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

export async function execute(
  _client: unknown,
  args: Args,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = requireServices(deps);
  const rule = ruleFromArgs(args);
  const view = await services.updateSubscriptionDownload(args.bgmId, rule);
  return { kind: 'subscription_update', bgmId: args.bgmId, ...view };
}
