/**
 * get_subscription_options 工具契约
 *
 * 职责：订阅规则可选值的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/subscription-options/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_subscription_options 的调用约定。 */
export const optionsContract: ToolContract = {
  tag: 'subscription_options_contract',
  readings: [
    'groups/resolutions/subtitles 是 AniBT 当前确有资源的可选项；episodeRange 是可识别集数范围。',
    'availableCount 是当前可用资源总数；每个字幕组只保留最近 30 条。',
    '设计规则时从这些可选项里取值；用户明确要求的值不在列表里时先说明。'
  ],
  example: { bgmId: 1424 }
};
