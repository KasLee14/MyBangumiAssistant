/**
 * manage_download 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const downloadTaskTool = defineTool({
  name: 'manage_download',
  description:
    '管理一条已存在的下载任务：暂停、继续、重试、定位保存目录或移出。只能操作来自资源查询结果或下载记录的 releaseId；移出不删除本地文件；不能用来添加任务。',
  presentation: {
    title: '管理下载任务',
    summaryKeys: ['action', 'releaseId'],
    group: 'read',
    effect: 'write'
  },
  input: schema,
  results: [],
  execute
});
