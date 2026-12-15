/**
 * 工具契约清单
 *
 * 职责：工具名到调用约定的映射，并把工具声明的结果种类渲染成披露段。
 * 边界：只建立对应关系与渲染；文案在同目录，披露在 utils/agent/extension。
 */
import * as z from 'zod';

import type { PromptSection, ToolContract } from '../../utils/contract/prompt.js';
import type { BangumiTool } from '../../utils/contract/tool.js';
import { ageContract } from './age.js';
import { browseSubjectsContract } from './browse-subjects.js';
import { checkContract } from './check.js';
import { collectionsContract } from './collections.js';
import { commentsContract } from './comments.js';
import { connectionContract } from './connection.js';
import { detailsContract } from './details.js';
import { downloadTaskContract } from './download-task.js';
import { downloadsContract } from './downloads.js';
import { getCalendarContract } from './get-calendar.js';
import { manageContract } from './manage.js';
import { optionsContract } from './options.js';
import { previewContract } from './preview.js';
import { relationsContract } from './relations.js';
import { releasesContract } from './releases.js';
import { renderToolContract } from './render.js';
import { searchCharactersContract } from './search-characters.js';
import { searchPersonsContract } from './search-persons.js';
import { searchSubjectsContract } from './search-subjects.js';
import { subscriptionsContract } from './subscriptions.js';
import { updateContract } from './update.js';

/** 二十个工具的调用约定；键与工具名逐字一致。 */
export const TOOL_CONTRACTS: Readonly<Record<string, ToolContract>> = {
  search_subjects: searchSubjectsContract,
  search_persons: searchPersonsContract,
  search_characters: searchCharactersContract,
  get_releases: releasesContract,
  get_calendar: getCalendarContract,
  browse_subjects: browseSubjectsContract,
  get_details: detailsContract,
  get_relations: relationsContract,
  get_subject_comments: commentsContract,
  get_user_collections: collectionsContract,
  resolve_age: ageContract,
  get_subscriptions: subscriptionsContract,
  manage_subscription: manageContract,
  get_subscription_options: optionsContract,
  preview_subscription: previewContract,
  update_subscription_rule: updateContract,
  check_subscription: checkContract,
  get_downloads: downloadsContract,
  manage_download: downloadTaskContract,
  test_download_connection: connectionContract
};

/** 示例必须是该工具 schema 能解析的合法参数；写错就带病启动，宁可在入口停住。 */
function assertExample(tool: BangumiTool, contract: ToolContract): void {
  const parsed = z.object(tool.input).safeParse(contract.example);
  if (!parsed.success) {
    throw new Error(`工具契约示例不合法：${tool.name} ${contract.tag}：${parsed.error.message}`);
  }
}

/** 渲染工具契约：清单必须一一对应，结果种类取自工具声明，格式由渲染器保证。 */
export function buildToolPrompts(
  tools: readonly BangumiTool[]
): Readonly<Record<string, PromptSection>> {
  const named = new Set(tools.map(tool => tool.name));
  const missing = [...named].filter(name => TOOL_CONTRACTS[name] === undefined);
  const extra = Object.keys(TOOL_CONTRACTS).filter(name => !named.has(name));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `工具提示词与工具清单不一致：缺 ${missing.join('、') || '无'}；多 ${extra.join('、') || '无'}。`
    );
  }
  const prompts: Record<string, PromptSection> = {};
  for (const tool of tools) {
    const contract = TOOL_CONTRACTS[tool.name];
    if (contract === undefined) {
      throw new Error(`工具 ${tool.name} 没有声明调用约定。`);
    }
    const kinds = tool.results ?? [];
    assertExample(tool, contract);
    prompts[tool.name] = renderToolContract(tool.name, contract, kinds);
  }
  return prompts;
}
