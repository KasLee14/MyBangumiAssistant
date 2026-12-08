/**
 * manage_subscription 工具契约
 *
 * 职责：本地订阅写操作的口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/manage/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** manage_subscription 的调用约定。 */
export const manageContract: ToolContract = {
  tag: 'manage_contract',
  readings: [
    'add 会按 bgmId 拉一次 AniBT 并存快照；remove 只删本机记录。',
    '只改本机订阅文件，不改 Bangumi 账户；用户没有明确说订阅/取消订阅时不要调用。',
    'bgmId 必须是用户确认过的 Bangumi 条目 ID；name 与 nameCn 有就带上，方便列表展示。'
  ],
  example: {
    action: 'add',
    bgmId: 624085,
    name: '乱世千金倪亚‧利斯顿转生为娇弱千金的弑神武人华丽无双录',
    nameCn: ''
  }
};
