/**
 * get_downloads 工具契约
 *
 * 职责：下载任务查询的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/downloads/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_downloads 的调用约定。 */
export const downloadsContract: ToolContract = {
  tag: 'downloads_contract',
  readings: [
    'records 是真实下载记录与 qBittorrent 同步后的状态；status 区分 submitted/downloading/paused/completed/failed，progress 为 0–1。',
    'settings 只含非敏感设置与连接状态，不含密码；connection.state 为 unknown/connected/failed。',
    '任务查询只读；暂停、继续、重试、定位目录与移出用 manage_download。',
    '下载提交只能由用户在资源卡片上点具体版本的「下载」，模型没有直接添加任务的工具。'
  ],
  example: {}
};
