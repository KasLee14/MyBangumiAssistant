/**
 * get_subject_comments 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { commentsApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const commentsTool = defineTool({
  name: 'get_subject_comments',
  description:
    '获取 Bangumi 作品的公开用户吐槽/短评（来自 next.bgm.tv/p1 社区接口，已清洗 BBCode，用于了解大众评价与口碑）。',
  presentation: { title: '读取评论', family: 'tools', summaryKeys: ['subject_id'] },
  input: schema,
  api: commentsApi,
  results: ['subject_comments'],
  execute
});
