/**
 * get_relations 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { relationsApi } from './api.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const relationsTool = defineTool({
  name: 'get_relations',
  description: '查询作品的关联作品、角色声优、制作人员、章节，或人物参与的作品与角色。',
  presentation: { title: '读取关联', summaryKeys: ['kind'] },
  input: schema,
  api: relationsApi,
  results: [
    'subject_relations',
    'subject_characters',
    'subject_persons',
    'episodes',
    'person_subjects',
    'person_characters'
  ],
  execute
});
