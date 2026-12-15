/**
 * get_downloads 执行
 *
 * 职责：通过共享服务读取下载设置、任务记录与连接状态。
 * 边界：不暴露密码；不添加任务；不删除文件。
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
  const view = await services.downloadView();
  return {
    kind: 'downloads',
    settings: {
      configured: view.settings.configured,
      downloadRoot: view.settings.downloadRoot,
      category: view.settings.category,
      autoCheckEnabled: view.settings.autoCheckEnabled,
      checkIntervalMinutes: view.settings.checkIntervalMinutes,
      checkOnStartup: view.settings.checkOnStartup,
      connection: view.settings.connection
    },
    records: view.records,
    activeCount: view.activeCount,
    fetchedAt: view.fetchedAt
  };
}
