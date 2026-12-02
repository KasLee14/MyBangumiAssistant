/**
 * get_user_collections 工具契约
 *
 * 职责：公开收藏的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/collections/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_user_collections 的调用约定。 */
export const collectionsContract: ToolContract = {
  tag: 'collections_contract',
  readings: [
    '正文只写结论（如「看了 12 部」）与口径。',
    '只包含该用户公开可见的收藏，私密收藏不会出现；数量比用户预期少时说明这一点。',
  ],
  display: '写 [[view:collection-list|username]]；收藏不含大众评分。',
  example: { username: 'sai', subject_type: 2, collection_type: 2, limit: 20 },
};
