/**
 * preview_subscription 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const subscriptionPreviewTool = defineTool({
  name: 'preview_subscription',
  description:
    '预览一条自动下载规则会命中的资源、命中数量与保存后会新增的下载数；只预览，不写规则、不提交下载。用户确认预览后，才调用 update_subscription_rule 保存。',
  presentation: {
    title: '预览订阅规则',
    summaryKeys: ['bgmId'],
    group: 'read',
    effect: 'read'
  },
  input: schema,
  results: [],
  execute
});
