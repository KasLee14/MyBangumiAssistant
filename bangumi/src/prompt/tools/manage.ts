/**
 * manage_subscription 工具契约
 *
 * 职责：本地订阅增删的口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/local/manage/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** manage_subscription 的调用约定。 */
export const manageContract: ToolContract = {
  tag: 'manage_contract',
  readings: [
    'add 会按 bgmId 拉一次 AniBT 并存快照，默认仅订阅资源；规则要用 update_subscription_rule 保存。',
    'remove 只删本机订阅记录，不改 Bangumi 收藏账户，已有下载任务与本地文件保留。',
    '用户没有明确说订阅或取消订阅时不要调用；bgmId 必须是用户确认过的 Bangumi 条目 ID。',
    'name/nameCn/image 有就带上，方便列表展示。'
  ],
  example: {
    action: 'add',
    bgmId: 1424,
    name: 'けいおん!',
    nameCn: '轻音少女'
  }
};
