/**
 * manage_subscription 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const manageSubscriptionTool = defineTool({
  name: 'manage_subscription',
  description:
    '新增或移除本机动漫订阅：action="add" 会按 Bangumi 条目 ID 拉一次 AniBT 最新资源并存快照；action="remove" 只删本地记录。不写 Bangumi 账户。',
  presentation: {
    title: '管理订阅',
    family: 'write',
    summaryKeys: ['bgmId'],
    group: 'read',
    effect: 'write'
  },
  input: schema,
  results: [],
  execute
});
