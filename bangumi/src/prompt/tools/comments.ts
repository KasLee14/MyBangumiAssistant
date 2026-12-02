/**
 * get_subject_comments 工具契约
 *
 * 职责：评论的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/comments/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_subject_comments 的调用约定。 */
export const commentsContract: ToolContract = {
  tag: 'comments_contract',
  readings: [
    '正文只写口碑结论与样本口径：来源、第几页、几条。',
    '这是公开吐槽样本，不代表全体评分；回答「评价如何」时结合评分与样本说，不把样本当统计。',
    '只对实际查过评论的条目写口碑；其他条目若只看过评分/排名，写明「未看评论，仅按评分判断」。',
    '样本只有几条时，不用「普遍/多数/反复」这类统计词，只写「样本中 X 条提到…」。',
  ],
  display: '多条评价写 [[view:comment-stream|1424]]；只引用一句原话时用文字。',
  example: { subject_id: 1424, limit: 10, offset: 0 },
};
