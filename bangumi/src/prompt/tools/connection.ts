/**
 * test_download_connection 工具契约
 *
 * 职责：连接测试的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/connection/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** test_download_connection 的调用约定。 */
export const connectionContract: ToolContract = {
  tag: 'download_connection_contract',
  readings: [
    '用本机已保存的设置测试 qBittorrent，返回 state、version、message 与 checkedAt。',
    '只报告连接结果；不能用工具修改账号、密码或地址，让用户在「下载设置」里改。',
    'state=failed 时转述 message 并建议检查设置或稍后重试，不要编造版本号。'
  ],
  example: {}
};
