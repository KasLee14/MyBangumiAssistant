/**
 * 工具清单与分组
 *
 * 职责：一张清单回答「有哪些工具、按什么顺序声明、归到哪一组」。
 * 边界：只建立标识到实现的对应，不写任何工具内部逻辑与注册动作。
 */
import type { ToolCatalog } from '../../utils/contract/tool.js';
import { catalogEntry } from './blueprint.js';
import { browseTool } from '../impl/browse.js';
import { collectionsTool } from '../impl/collections.js';
import { commentsTool } from '../impl/comments.js';
import { detailsTool } from '../impl/details.js';
import { relationsTool } from '../impl/relations.js';
import { searchTool } from '../impl/search.js';
import type { BangumiTool } from './contract.js';

/** 目录顺序即模型看到的声明顺序。 */
export const BANGUMI_TOOLS: readonly BangumiTool[] = [
  searchTool,
  browseTool,
  detailsTool,
  relationsTool,
  commentsTool,
  collectionsTool,
];

/** 只读业务工具：6 个聚合入口，全量对模型可见。 */
export const TOOL_GROUPS: ToolCatalog = [
  {
    id: 'bangumi-read',
    title: 'Bangumi 只读工具',
    summary: '作品、角色、人物、章节、评论与公开收藏的聚合查询。',
    effect: 'read',
    tools: BANGUMI_TOOLS.map(catalogEntry),
  },
];
