/**
 * manage_subscription 执行
 *
 * 职责：通过共享业务服务新增或删除本地订阅。
 * 边界：只写本机订阅文件；不改 Bangumi 账户。
 */
import type * as z from 'zod';

import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 按 action 加或删订阅 */
export async function execute(
  _client: unknown,
  args: Args,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = deps?.services;
  if (services === undefined) throw new Error('缺少业务服务，无法写入订阅。');
  if (args.action === 'add') {
    const item = await services.addSubscription({
      bgmId: args.bgmId,
      ...(args.name === undefined ? {} : { name: args.name }),
      ...(args.nameCn === undefined ? {} : { nameCn: args.nameCn }),
      ...(args.image === undefined ? {} : { image: args.image })
    });
    return { ok: true, action: 'add', item };
  }
  const removed = services.removeSubscription(args.bgmId);
  return { ok: true, action: 'remove', removed };
}
