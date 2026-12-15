/**
 * manage_download 执行
 *
 * 职责：按动作调用共享下载服务并回传真实记录与说明。
 * 边界：移出始终 deleteFiles=false；添加任务没有工具入口。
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
  if (args.action === 'pause') {
    return {
      kind: 'download_action',
      action: args.action,
      ...(await services.pauseDownload(args.releaseId))
    };
  }
  if (args.action === 'resume') {
    return {
      kind: 'download_action',
      action: args.action,
      ...(await services.resumeDownload(args.releaseId))
    };
  }
  if (args.action === 'retry') {
    return {
      kind: 'download_action',
      action: args.action,
      ...(await services.retryDownload(args.releaseId))
    };
  }
  if (args.action === 'reveal') {
    return {
      kind: 'download_action',
      action: args.action,
      ...services.revealDownload(args.releaseId)
    };
  }
  return {
    kind: 'download_action',
    action: args.action,
    ...(await services.removeDownload(args.releaseId, false))
  };
}
