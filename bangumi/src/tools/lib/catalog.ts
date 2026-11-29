/**
 * 工具清单
 *
 * 职责：一张清单回答「有哪些工具、按什么顺序声明」；注册、目录与呈现都只从它投影。
 * 边界：只建立顺序，不写任何工具内部逻辑、分组文案与注册动作。
 */
import type { BangumiTool } from '../../utils/contract/tool.js';
import { browseTool } from '../impl/browse.js';
import { collectionsTool } from '../impl/collections.js';
import { commentsTool } from '../impl/comments.js';
import { detailsTool } from '../impl/details.js';
import { relationsTool } from '../impl/relations.js';
import { searchTool } from '../impl/search.js';

/** 目录顺序即模型看到的声明顺序。 */
export const BANGUMI_TOOLS: readonly BangumiTool[] = [
  searchTool,
  browseTool,
  detailsTool,
  relationsTool,
  commentsTool,
  collectionsTool,
];
