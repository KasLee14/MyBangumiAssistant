/**
 * search 工具契约
 *
 * 职责：search 的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/search/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** search 的调用约定。 */
export const searchContract: ToolContract = {
  tag: 'search_contract',
  readings: [
    'page.total 只是估计值（totalKind=estimated），只表示还有未取回的条目；不要据此推断剩余条目的类型或内容，也不要说成「全站共 N 部」。',
    '需要更多时沿 page.nextOffset 续读；未续读就写「其余未查看」。',
    '结果包含多种类型（动画/书籍/音乐等）时，正文首句写明类型构成，例如「前 5 条含 3 部动画、2 部漫画」；有 typeCounts 时以它为准，不擅自过滤，也不假装只有一种类型。',
    '只有 0 结果或用户明确要更多时才换关键词重搜。',
  ],
  display: '多条结果写一行标记（如 [[view:subject-list|1424,3774,12426]]），只引用回答需要的条目；1~2 条且正文能说清时用文字。',
  example: { target: 'subject', keyword: '轻音少女', subject_type: 2, limit: 20 },
};
