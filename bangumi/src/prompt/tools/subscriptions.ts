/**
 * get_subscriptions 工具契约
 *
 * 职责：本地订阅的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/subscriptions/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_subscriptions 的调用约定。 */
export const subscriptionsContract: ToolContract = {
  tag: 'subscriptions_contract',
  readings: [
    '只返回本机保存的订阅；refresh=true 时只向 AniBT 刷新资源快照，不提交下载。',
    'state 为 not_found 表示 AniBT 未收录，no_resources 表示已收录但暂无发布，failed 表示上次刷新失败、旧快照保留。',
    'releases 是最近几条资源，含字幕组、分辨率、字幕类型、大小与磁力链接；download 为 null 表示仅追踪资源。',
    '需要按规则立即提交下载时用 check_subscription；刷新快照本身不会添加任务。'
  ],
  example: { refresh: false, limit: 10 }
};
