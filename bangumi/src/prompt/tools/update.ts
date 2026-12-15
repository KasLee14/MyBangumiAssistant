/**
 * update_subscription_rule 工具契约
 *
 * 职责：保存订阅规则的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/subscription-update/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** update_subscription_rule 的调用约定。 */
export const updateContract: ToolContract = {
  tag: 'subscription_update_contract',
  readings: [
    '只有用户明确要求保存规则时调用；enabled=false 表示改为仅订阅资源，原有下载任务保留。',
    '保存后会立即检查，可能按规则提交符合条件的新任务；added 是本次新增数，error 是失败原因。',
    '不要绕过预览直接猜测规则；用户说的字段与预览展示一致再保存。',
    '只写本机订阅文件，不改 Bangumi 账户。'
  ],
  example: { bgmId: 1424, enabled: true, scope: 'from', startEpisode: 8, groupName: '示例组' }
};
