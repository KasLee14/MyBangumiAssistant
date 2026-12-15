/**
 * test_download_connection 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const connectionTool = defineTool({
  name: 'test_download_connection',
  description:
    '用本机已保存的 qBittorrent 设置测试连接，返回连接状态与版本。不可用参数修改设置，也不接收账号密码；设置请让用户在「下载设置」里修改。',
  presentation: { title: '测试下载连接', summaryKeys: [], group: 'read', effect: 'read' },
  input: schema,
  results: [],
  execute
});
