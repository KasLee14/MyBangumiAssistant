/**
 * check_subscription 工具契约
 *
 * 职责：立即检查订阅的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/subscription-check/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** check_subscription 的调用约定。 */
export const checkContract: ToolContract = {
  tag: 'subscription_check_contract',
  readings: [
    '立即检查一条已订阅作品，可能按已保存的自动下载规则向 qBittorrent 提交任务；调用前要明确告知用户。',
    'added 是本次新增下载数，error 是失败原因；仅看快照用 get_subscriptions(refresh=true)。',
    '只写本机记录与下载器任务，不改 Bangumi 账户。'
  ],
  example: { bgmId: 1424 }
};
