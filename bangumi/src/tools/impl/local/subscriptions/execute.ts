/**
 * get_subscriptions 执行
 *
 * 职责：读本地订阅，必要时先刷新一部分最新资源。
 * 边界：只写本机订阅文件；不写 Bangumi 账户。
 */
import type * as z from 'zod';

import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { publicSubscription } from '../../../../utils/downloads/index.js';
import {
  readProfile,
  readSubscriptions,
  refreshSubscriptions
} from '../../../../utils/web/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 读订阅列表；`refresh` 为 true 时先刷一批 */
export async function execute(
  _client: unknown,
  args: Args,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  if (deps === undefined) throw new Error('缺少本机数据目录，无法读取订阅。');
  const refreshed = args.refresh ? await refreshSubscriptions(deps.agentDir, args.limit) : null;
  return {
    kind: 'subscriptions',
    username: readProfile(deps.agentDir),
    items:
      refreshed === null
        ? readSubscriptions(deps.agentDir).map(publicSubscription)
        : refreshed.items,
    ...(refreshed === null ? {} : { refreshed: refreshed.refreshed, failed: refreshed.failed })
  };
}
