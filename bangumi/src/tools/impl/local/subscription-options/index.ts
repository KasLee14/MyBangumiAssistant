/**
 * get_subscription_options 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const subscriptionOptionsTool = defineTool({
  name: 'get_subscription_options',
  description:
    '读取一部作品在 AniBT 当前可用的字幕组、分辨率、字幕类型与集数范围，用于设计或调整订阅下载规则。只读，不保存规则。',
  presentation: { title: '读取订阅选项', summaryKeys: ['bgmId'], group: 'read', effect: 'read' },
  input: schema,
  results: [],
  execute
});
