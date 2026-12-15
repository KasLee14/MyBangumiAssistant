/**
 * 工具清单
 *
 * 职责：一张清单回答「有哪些工具、按什么顺序声明」；注册、目录与呈现都只从它投影。
 * 边界：只建立顺序，不写任何工具内部逻辑、分组文案与注册动作。
 */
import type { BangumiTool } from '../../utils/contract/tool.js';
import { ageTool } from '../impl/local/age/index.js';
import { connectionTool } from '../impl/local/connection/index.js';
import { downloadTaskTool } from '../impl/local/download-task/index.js';
import { downloadsTool } from '../impl/local/downloads/index.js';
import { manageSubscriptionTool } from '../impl/local/manage/index.js';
import { subscriptionCheckTool } from '../impl/local/subscription-check/index.js';
import { subscriptionOptionsTool } from '../impl/local/subscription-options/index.js';
import { subscriptionPreviewTool } from '../impl/local/subscription-preview/index.js';
import { subscriptionUpdateTool } from '../impl/local/subscription-update/index.js';
import { getSubscriptionsTool } from '../impl/local/subscriptions/index.js';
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

/** 目录顺序即模型看到的声明顺序：先查询，再本机订阅、规则与下载任务。 */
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
  ageTool,
  getSubscriptionsTool,
  manageSubscriptionTool,
  subscriptionOptionsTool,
  subscriptionPreviewTool,
  subscriptionUpdateTool,
  subscriptionCheckTool,
  downloadsTool,
  downloadTaskTool,
  connectionTool
];
