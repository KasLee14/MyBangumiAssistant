/**
 * 展示口径
 *
 * 职责：视图标记的语法与能力清单，以及正文与视图的分工。
 * 边界：只放跨工具口径；单个工具配哪个视图在 ../tools/。
 */
import { VIEW_NAMES, VIEW_SUMMARIES } from '@bgm/contract';
import type { PromptSection } from '../../utils/contract/prompt.js';

const VIEW_HEAD = `正文里可以用独占一行的标记展示结构化数据，只有写了标记才会展示。
语法：[[view:<视图名>|<id 列表>]]，id 是数据里出现过的；详情类只取一个，calendar 不需要。`;

/** 视图清单：名字与一句能力都来自跨端契约，顺序即提示词顺序 */
const VIEW_LIST = VIEW_NAMES.map((name) => `- ${name}：${VIEW_SUMMARIES[name]}`);

const VIEW_TAIL = `选择原则：需要并列比较、成组呈现、完整档案或评价样本时用视图；因果、过程、判断用文字。视图已经展示名称、评分、排名、人数、日期与标签，正文不要重复列名或抄这些字段，最多写一句结论，不点评名单里的具体条目。用户明确要一份文字清单时才用文字列，此时不配列表视图。对比表只放视图没有的派生指标，表注一行写口径（分子/分母）。`;

const VIEW_CATALOG_TEXT = [VIEW_HEAD, ...VIEW_LIST, VIEW_TAIL].join('\n');

const RESULT_VIEW_TEXT = `查询结果不会自动展示；需要展示时，按上面的视图标记写。
- 短答案直接文字回答，不要为了展示而调用工具。
- 视图就是答案：正文只写一句结论，不重复列名，也不点评名单里的条目。
- 引用历史结果前先确认数据还在上下文里，不在就重新调用。
- 不写「我先查一下」「已取到」「已核对」这类过程说明。`;

/** 视图段：标记语法、能力清单与选择原则。 */
export const VIEW_CATALOG: PromptSection = { tag: 'view_catalog', text: VIEW_CATALOG_TEXT };

/** 展示段：视图与正文的分工。 */
export const RESULT_VIEW: PromptSection = { tag: 'result_view', text: RESULT_VIEW_TEXT };
