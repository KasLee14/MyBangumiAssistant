/**
 * search 工具契约
 *
 * 职责：search 的视图、分页口径与调用示例，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const SEARCH_CONTRACT_TEXT = `search 返回作品列表、人物列表或角色列表视图。正文不要复述视图里的评分、排名、人数、日期与标签；用户要求列出结果时，只按顺序列名称，不逐条附加这些字段，类型构成按后文规则处理。
page.total 只是估计值（totalKind=estimated），只表示还有未取回的条目，不要据此推断剩余条目的类型或内容，也不要说成「全站共 N 部」；需要更多时沿 page.nextOffset 续读，未续读就写「其余未查看」。
结果包含多种类型（动画/书籍/音乐等）时，正文首句写明类型构成，例如「前 5 条含 3 部动画、2 部漫画」；结果里有 typeCounts（本次返回条目的类型计数）时以它为准。不擅自过滤，也不假装只有一种类型。
只有 0 结果或用户明确要更多时才换关键词重搜。
展示：条目用 [[view:subject-list|1424,3774,12426]]，人物用 person-list，角色用 character-list；1~2 条且正文能说清时用文字。只引用需要的条目。
示例：{"target":"subject","keyword":"轻音少女","subject_type":2,"limit":20}`;

/** search 的调用约定。 */
export const searchContract: PromptSection = { tag: 'search_contract', text: SEARCH_CONTRACT_TEXT };
