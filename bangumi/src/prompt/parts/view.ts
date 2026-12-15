/**
 * 展示口径
 *
 * 职责：展示意图清单、标记语法，以及正文与展示的守恒规则。
 * 边界：不放工具参数与数据口径；单个工具的口径在 ../tools/。
 */
import { SHOW_INTENTS, SHOW_SPECS } from '@bgm/contract';

import type { PromptSection } from '../../utils/contract/prompt.js';

const SHOW_HEAD = `正文里可以写展示标记，独占一行或写在一句话末尾都可以，只有写了才会展示。
语法：[[show:意图|参数]]，参数写成 key=value，多个用 & 连接；值只能取数据里出现过的 id、用户名或枚举。`;

/** 意图清单：名字与一句能力都来自跨端契约，顺序即提示词顺序 */
const SHOW_LIST = SHOW_INTENTS.map(intent => {
  const spec = SHOW_SPECS[intent];
  return `- ${intent}（${spec.label}）：${spec.summary}；例如 ${spec.example}`;
});

const SHOW_RULES = `硬规则：
1. 一个字段只有一个来源：评分、排名、日期、声优、简介、评论、个人评分与进度这些内容以展示为准，正文不逐条抄；用户点名要的数字（评分、人数、日期）可以在正文写一次；任何一段最多点名两部，不要在一句里把已展示的名单串完。
2. 分条讲多个对象时，每条先写一句判断，紧跟这条自己的标记；一条回答可以有多个标记，不会互相覆盖。
3. 汇总清单只用于横向比较；不要先写一遍名单，再贴一个把所有条目列在一起的标记。
4. 因果、过程、判断用文字；并列比较、完整名单、单条档案用展示。拿不准用哪个意图时，选最能说清"用户想看的那一组东西"的那个。
5. 标记只能引用本轮已经取到的数据：要写 archive 就先 get_details，要写 comments 就先读评论，要写 airing 就先取放送表；ranked 与 entities 只能用本轮结果里出现过的 id；没有的数据不要写标记。
6. 资源结果用 releases；bgm 是作品 ID，ids 是本次结果里的 releaseId，可按用户筛选只引用其中几条；同一部作品多次查询时用 ids 区分结果。`;

const SHOW_CATALOG_TEXT = [SHOW_HEAD, ...SHOW_LIST, SHOW_RULES].join('\n');

const ANSWER_SHAPE_TEXT = `回答的形状：
- 正文写判断和差异，展示写细节数据：评分、排名、日期、声优、简介、评论这些以展示为准，正文不逐条抄，用户点名要的数字可以写一次。
- 简单问题用自然段，一两句就停；要逐项比较或确实并列时才分条，每条先给这一条自己的判断，紧跟这条自己的标记。
- 名单、榜单和搜索结果类问题，正文给一句判断或差异，不逐条分类点评；用户说「只看原创」这类筛选时，正文只给筛完的一到两条和一句理由，不把被筛掉的作品再列一遍。
- 查询结果不会自动展示，不写标记就只有文字；引用历史结果前先确认数据还在上下文里，不在就重新调用。
- 不写「我先查一下」「已取到」「已核对」这类过程说明。`;

/** 展示段：标记语法、意图清单与守恒规则。 */
export const SHOW_CATALOG: PromptSection = { tag: 'show_catalog', text: SHOW_CATALOG_TEXT };

/** 回答形状段：正文与展示的分工、分条时机与过程说明禁令。 */
export const ANSWER_SHAPE: PromptSection = { tag: 'answer_shape', text: ANSWER_SHAPE_TEXT };
