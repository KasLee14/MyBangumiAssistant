/**
 * test_download_connection 执行
 *
 * 职责：用已保存的设置测试一次 qBittorrent 连接。
 * 边界：不接收也不回传账号密码；不修改设置。
 */
import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { requireServices } from '../../../lib/services.js';

export async function execute(
  _client: unknown,
  _args: unknown,
  _signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = requireServices(deps);
  return { kind: 'download_connection', ...(await services.testDownloadConnection()) };
}
