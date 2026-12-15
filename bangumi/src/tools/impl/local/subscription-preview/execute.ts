/**
 * preview_subscription 执行
 *
 * 职责：把规则交给共享服务预览命中资源与保存后的影响。
 * 边界：只读预览，不写订阅文件，也不提交下载。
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
  const view = await services.subscriptionPreview({
    bgmId: args.bgmId,
    download: { ...ruleFromArgs(args), enabled: true }
  });
  return { kind: 'subscription_preview', bgmId: args.bgmId, ...view };
}
