/**
 * get_subject_comments 工具契约
 *
 * 职责：评论的视图与样本口径，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const COMMENTS_CONTRACT_TEXT = `get_subject_comments 返回评论流视图，正文只写口碑结论与样本口径（来源、第几页、几条），不要整段复述评论原文。
这是公开吐槽样本，不代表全体评分；回答「评价如何」时结合评分与样本说，不把样本当统计。
只对实际查过评论的条目写口碑；其他条目若只看过评分/排名，写明「未看评论，仅按评分判断」。
样本只有几条时，不用「普遍/多数/反复」这类统计词，只写「样本中 X 条提到…」。
展示：多条评价用 [[view:comment-stream|1424]]；正文只写口碑结论与样本口径，不要整段复述。只引用一句原话时用文字。
示例：{"subject_id":1424,"limit":10,"offset":0}`;

/** get_subject_comments 的调用约定。 */
export const commentsContract: PromptSection = { tag: 'comments_contract', text: COMMENTS_CONTRACT_TEXT };
