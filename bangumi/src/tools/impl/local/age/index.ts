/**
 * resolve_age 工具
 *
 * 职责：声明工具身份与呈现规格，整合 schema 与 execute。
 * 边界：参数契约在 schema.ts，执行逻辑在 execute.ts。
 */
import { defineTool } from '../../../lib/contract.js';
import { execute } from './execute.js';
import { schema } from './schema.js';

export const ageTool = defineTool({
  name: 'resolve_age',
  description:
    '按 Bangumi 作品信息查询 AGE 在线播放：auto 自动匹配，search 只列候选，select 解析选定的 AGE 条目。返回校验过的播放页或详情页地址；不自动打开外链，也查不到字幕组资源。',
  presentation: {
    title: '查找在线播放',
    summaryKeys: ['keyword', 'nameCn', 'bgmId'],
    group: 'read',
    effect: 'read'
  },
  input: schema,
  results: [],
  execute
});
