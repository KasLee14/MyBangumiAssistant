/**
 * manage_download 工具契约
 *
 * 职责：下载任务动作的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/download-task/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** manage_download 的调用约定。 */
export const downloadTaskContract: ToolContract = {
  tag: 'manage_download_contract',
  readings: [
    '只操作已存在的任务；releaseId 必须来自资源查询结果或下载记录，不接受模型编造。',
    'pause 暂停、resume 继续、retry 重试失败任务、reveal 定位保存目录、remove 移出任务。',
    'remove 永远不删除本地文件；需要删除文件时让用户在「我的 Bangumi」的移出确认里勾选。',
    '动作结果以 record.status/message 为准，失败时如实转述，不要声称成功。'
  ],
  example: { action: 'pause', releaseId: 'release-1' }
};
