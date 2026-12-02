/**
 * get_details 工具契约
 *
 * 职责：get_details 的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/details/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_details 的调用约定。 */
export const detailsContract: ToolContract = {
  tag: 'details_contract',
  readings: [
    '详情不含角色、Staff、评论、章节；需要这些时改用 get_relations 或 get_subject_comments。',
    'totalEpisodes 等字段与搜索结果不一致时，只说明「两个口径不一致」，不要自行归因（如正片+番外）；需要确认时查章节列表。',
  ],
  display: '单个对象写一行标记，如 [[view:subject-detail|1424]]。',
  example: { entity: 'subject', id: 1424, include: ['summary', 'infobox'] },
};
