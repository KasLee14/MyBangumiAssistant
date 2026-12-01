/**
 * get_user_collections 工具契约
 *
 * 职责：公开收藏的视图、可见范围与用户名规则，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const COLLECTIONS_CONTRACT_TEXT = `get_user_collections 返回收藏列表视图，正文只写结论（如「看了 12 部」）与口径，不复述列表条目。
只包含该用户公开可见的收藏，私密收藏不会出现；数量比用户预期少时说明这一点。username 只支持字母、数字、下划线或数字 UID。
展示：收藏列表用 [[view:collection-list|username]]；正文只写结论与口径，不要逐条复述。收藏不含大众评分。`;

/** get_user_collections 的调用约定。 */
export const collectionsContract: PromptSection = { tag: 'collections_contract', text: COLLECTIONS_CONTRACT_TEXT };
