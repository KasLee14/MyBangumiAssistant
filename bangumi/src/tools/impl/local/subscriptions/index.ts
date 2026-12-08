/**
 * get_subscriptions 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const getSubscriptionsTool = defineTool({
  name: 'get_subscriptions',
  description:
    '读取本机保存的动漫订阅与 AniBT 最新资源；refresh=true 时先刷新一部分（默认 10 条）。只读本地与 AniBT，不改 Bangumi 账户。',
  presentation: {
    title: '查询订阅',
    family: 'list',
    summaryKeys: [],
    group: 'read',
    effect: 'read'
  },
  input: schema,
  results: [],
  execute
});
