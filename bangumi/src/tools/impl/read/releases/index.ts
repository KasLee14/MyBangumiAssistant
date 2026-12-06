/**
 * search_releases 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { releasesApi } from './api.js';

export const releasesTool = defineTool({
  name: 'search_releases',
  description:
    '在蜜柑计划（Mikan Project）按关键词搜索动画资源种子：返回命中的番剧条目与资源列表（标题、字幕组、大小、发布时间、种子下载页）。只读，不下载、不登录。',
  presentation: { title: '搜番种子', family: 'search', summaryKeys: ['query'] },
  input: schema,
  api: releasesApi,
  results: ['releases'],
  execute,
});
