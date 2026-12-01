/**
 * get_details 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { detailsApi } from './api.js';

export const detailsTool = defineTool({
  name: 'get_details',
  description:
    '按实体类型和明确 ID 读取详细资料：支持作品（subject）、人物/公司（person）、角色（character）与单章节（episode）。',
  presentation: { title: '读取详情', family: 'detail', summaryKeys: ['entity'] },
  input: schema,
  api: detailsApi,
  results: ['subject_details', 'person_details', 'character_details', 'episode_details'],
  execute,
});
