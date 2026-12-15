/**
 * update_subscription_rule 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const subscriptionUpdateTool = defineTool({
  name: 'update_subscription_rule',
  description:
    '保存一条已订阅作品的自动下载规则；只有用户明确要求保存时才调用。规则立即生效并按当前检查结果可能提交符合条件的新任务，返回新增数与错误。',
  presentation: {
    title: '保存订阅规则',
    summaryKeys: ['bgmId'],
    group: 'read',
    effect: 'write'
  },
  input: schema,
  results: [],
  execute
});
