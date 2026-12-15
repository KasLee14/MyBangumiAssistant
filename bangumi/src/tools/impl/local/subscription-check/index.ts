/**
 * check_subscription 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const subscriptionCheckTool = defineTool({
  name: 'check_subscription',
  description:
    '立即检查一条已订阅作品并可能按已保存的自动下载规则提交任务。只刷新快照用 get_subscriptions(refresh=true)；需要可能提交下载时再用本工具。',
  presentation: {
    title: '检查订阅更新',
    summaryKeys: ['bgmId'],
    group: 'read',
    effect: 'write'
  },
  input: schema,
  results: [],
  execute
});
