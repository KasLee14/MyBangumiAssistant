/**
 * get_releases 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { releasesApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const releasesTool = defineTool({
  name: 'get_releases',
  description:
    '按 Bangumi 条目 ID 查询 AniBT 可获取的动画资源版本（字幕组、分辨率、字幕语言与类型、大小、发布时间）；只读，不提交下载。先确认 bgmId，再用结果里的 releaseId 引用具体版本。',
  presentation: {
    title: '查询资源',
    summaryKeys: ['bgmId', 'episode'],
    group: 'read',
    effect: 'read'
  },
  input: schema,
  api: releasesApi,
  results: ['releases'],
  execute
});
