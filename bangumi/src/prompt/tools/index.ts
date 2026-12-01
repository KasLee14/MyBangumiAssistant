/**
 * 工具契约清单
 *
 * 职责：工具名到调用时披露段的映射，并与注入的工具清单双向对账。
 * 边界：只建立对应关系；段文案在同目录，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';
import { browseContract } from './browse.js';
import { collectionsContract } from './collections.js';
import { commentsContract } from './comments.js';
import { detailsContract } from './details.js';
import { relationsContract } from './relations.js';
import { searchContract } from './search.js';

/** 六个查询工具的调用约定；键与工具名逐字一致。 */
export const TOOL_PROMPTS: Readonly<Record<string, PromptSection>> = {
  search: searchContract,
  browse: browseContract,
  get_details: detailsContract,
  get_relations: relationsContract,
  get_subject_comments: commentsContract,
  get_user_collections: collectionsContract,
};

/** 工具清单与契约清单必须一一对应；缺一个或多一个直接抛错。 */
export function assertToolPromptCoverage(toolNames: readonly string[]): void {
  const named = new Set(toolNames);
  const missing = [...named].filter((name) => TOOL_PROMPTS[name] === undefined);
  const extra = Object.keys(TOOL_PROMPTS).filter((name) => !named.has(name));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `工具提示词与工具清单不一致：缺 ${missing.join('、') || '无'}；多 ${extra.join('、') || '无'}。`,
    );
  }
}
