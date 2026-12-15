/**
 * get_downloads 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const downloadsTool = defineTool({
  name: 'get_downloads',
  description:
    '查询本机 qBittorrent 下载任务、真实进度、连接状态与非敏感设置。不会返回账号密码，也不会创建任务。',
  presentation: { title: '查看下载任务', summaryKeys: [], group: 'read', effect: 'read' },
  input: schema,
  results: [],
  execute
});
