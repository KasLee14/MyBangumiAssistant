/**
 * get_subscriptions 执行
 *
 * 职责：通过共享业务服务读本机订阅，必要时只刷新资源快照。
 * 边界：不触发自动下载；不改 Bangumi 账户。
 */
import type * as z from 'zod';

import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 读订阅列表；`refresh` 为 true 时只刷新快照 */
export async function execute(
  _client: unknown,
  args: Args,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = deps?.services;
  if (services === undefined) throw new Error('缺少业务服务，无法读取订阅。');
  if (args.refresh) {
    const refreshed = await services.refreshSubscriptions(args.limit);
    return {
      kind: 'subscriptions',
      username: services.subscriptionsView().username,
      items: refreshed.items,
      refreshed: refreshed.refreshed,
      failed: refreshed.failed,
      downloaded: refreshed.downloaded
    };
  }
  const view = services.subscriptionsView();
  return {
    kind: 'subscriptions',
    username: view.username,
    items: view.items
  };
}
