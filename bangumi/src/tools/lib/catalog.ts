/**
 * 工具清单
 *
 * 职责：一张清单回答「有哪些工具、按什么顺序声明」；注册、目录与呈现都只从它投影。
 * 边界：只建立顺序，不写任何工具内部逻辑、分组文案与注册动作。
 */
import type { BangumiTool } from '../../utils/contract/tool.js';
import { browseSubjectsTool } from '../impl/read/browse-subjects/index.js';
import { collectionsTool } from '../impl/read/collections/index.js';
import { commentsTool } from '../impl/read/comments/index.js';
import { detailsTool } from '../impl/read/details/index.js';
import { getCalendarTool } from '../impl/read/get-calendar/index.js';
import { relationsTool } from '../impl/read/relations/index.js';
import { releasesTool } from '../impl/read/releases/index.js';
import { searchCharactersTool } from '../impl/read/search-characters/index.js';
import { searchPersonsTool } from '../impl/read/search-persons/index.js';
import { searchSubjectsTool } from '../impl/read/search-subjects/index.js';
import { getSubscriptionsTool } from '../impl/local/subscriptions/index.js';
import { manageSubscriptionTool } from '../impl/local/manage/index.js';
import { CONTENT_TOOLS } from '../impl/content/index.js';

/** 目录顺序即模型看到的声明顺序：先搜索，再浏览，最后详情、关联与本地订阅。 */
export const BANGUMI_TOOLS: readonly BangumiTool[] = [
  searchSubjectsTool,
  searchPersonsTool,
  searchCharactersTool,
  releasesTool,
  getCalendarTool,
  browseSubjectsTool,
  detailsTool,
  relationsTool,
  commentsTool,
  collectionsTool,
  getSubscriptionsTool,
  manageSubscriptionTool,
  ...CONTENT_TOOLS,
];
