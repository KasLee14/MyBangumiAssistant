/**
 * get_relations 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { schema } from './schema.js';
import { execute } from './execute.js';
import { relationsApi } from './api.js';

export const relationsTool = defineTool({
  name: 'get_relations',
  description:
    '沿作品或人物查询关联列表。source_type="subject" 时 kind 可选 relations(关联作品)/characters(角色与声优)/persons(制作人员Staff)/episodes(章节列表)；source_type="person" 时 kind 可选 subjects(参与制作作品)/characters(配音/出演角色)。',
  presentation: { title: '读取关联', family: 'list', summaryKeys: ['kind'] },
  input: schema,
  api: relationsApi,
  results: [
    'subject_relations',
    'subject_characters',
    'subject_persons',
    'episodes',
    'person_subjects',
    'person_characters',
  ],
  execute,
});
