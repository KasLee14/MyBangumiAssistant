/**
 * 展示口径
 *
 * 职责：视图标记的语法与能力清单，以及正文与视图的分工。
 * 边界：只放跨工具口径；单个工具配哪个视图在 ../tools/。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const VIEW_CATALOG_TEXT = `正文里可以用独占一行的标记展示结构化数据，只有写了标记才会展示。
语法：[[view:<视图名>|<id 列表>]]，id 是数据里出现过的；详情类只取一个，calendar 不需要。
- subject-list：作品列表，含名称、类型、评分、排名与评分人数；卡片或表格由界面决定
- person-list：人物列表，含姓名与职业；Staff 名单按职位分组，其余按数量出卡片或横条
- character-list：角色列表，含角色名与类型
- subject-characters：作品角色，带关系与声优
- person-characters：声优作品，带配音角色与作品名
- episode-list：章节列表，按类型分组，只有集号与标题
- subject-detail：作品档案，含封面、评分、简介、评分分布、标签与资料
- person-detail：人物档案，含职业、简介、性别、生日与资料
- character-detail：角色档案，含立绘、类型、简介与资料
- episode-detail：单集详情，含集号、标题、日期、时长与简介
- comment-stream：评论流，含昵称、评分、时间与正文
- collection-list：公开收藏，含名称、个人评分、状态、进度与短评
- calendar：当季放送表，每天评分前 3
选择原则：需要并列比较、成组呈现、完整档案或评价样本时用视图；因果、过程、判断用文字。视图已有的评分、排名、人数、日期、标签正文不要再抄；用户要求列出条目时，正文只列名称，不附加这些字段。对比表只放视图没有的派生指标，并在表头或表注写口径（分子/分母）。`;

const RESULT_VIEW_TEXT = `查询结果不会自动展示；需要展示时，按上面的视图标记写。
- 短答案直接文字回答，不要为了展示而调用工具。
- 引用历史结果前先确认数据还在上下文里，不在就重新调用。
- 不写「我先查一下」「已取到」「已核对」这类过程说明。`;

/** 视图段：标记语法、能力清单与选择原则。 */
export const VIEW_CATALOG: PromptSection = { tag: 'view_catalog', text: VIEW_CATALOG_TEXT };

/** 展示段：视图与正文的分工。 */
export const RESULT_VIEW: PromptSection = { tag: 'result_view', text: RESULT_VIEW_TEXT };
