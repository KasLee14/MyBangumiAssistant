/**
 * get_user_collections 工具契约
 *
 * 职责：公开收藏的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/collections/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_user_collections 的调用约定。 */
export const collectionsContract: ToolContract = {
  tag: 'collections_contract',
  readings: [
    '要看自己给的评分、比较收藏里的几部时，用 collections 带 ids；不要用 ranked 代替，个人评分只在收藏条目里。',
    '只包含该用户公开可见的收藏，私密收藏不会出现；数量比用户预期少时说明这一点。',
  ],
  example: { username: 'sai', subject_type: 2, collection_type: 2, limit: 20 },
};
