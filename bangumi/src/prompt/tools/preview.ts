/**
 * preview_subscription 工具契约
 *
 * 职责：规则预览的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/subscription-preview/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** preview_subscription 的调用约定。 */
export const previewContract: ToolContract = {
  tag: 'subscription_preview_contract',
  readings: [
    '只预览，不保存规则、不提交下载；matched 是命中数，additions 是保存后本次会新增的下载数，skipped 是已存在或不在范围内的数量。',
    'releases 最多 12 条，truncated=true 时说明还有未展示命中。',
    'scope=future 表示只追新集，本次不会补下载已发布资源；scope=from 时看 startEpisode。',
    '把预览结果讲清楚后再问用户是否保存；用户确认后才调用 update_subscription_rule。'
  ],
  example: { bgmId: 1424, scope: 'from', startEpisode: 8, groupName: '示例组' }
};
