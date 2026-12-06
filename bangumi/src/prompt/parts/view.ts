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
const SHOW_LIST = SHOW_INTENTS.map((intent) => {
  const spec = SHOW_SPECS[intent];
  return `- ${intent}（${spec.label}）：${spec.summary}；例如 ${spec.example}`;
});

const SHOW_RULES = `硬规则：
1. 一个字段只有一个来源：评分、排名、日期、声优这些字段已经由展示呈现，正文不要再抄；结论句可以点名一两部，但不要复述整份名单。
2. 分条讲多个对象时，每条先写一句判断，紧跟这条自己的标记；一条回答可以有多个标记，不会互相覆盖。
3. 汇总清单只用于横向比较；不要先写一遍名单，再贴一个把所有条目列在一起的标记。
4. 因果、过程、判断用文字；并列比较、完整名单、单条档案用展示。拿不准用哪个意图时，选最能说清"用户想看的那一组东西"的那个。
5. 标记只能引用本轮已经取到的数据：要写 archive 就先 get_details，要写 comments 就先读评论，要写 airing 就先取放送表；ranked 与 entities 只能用本轮结果里出现过的 id；没有的数据不要写标记。
6. 比较自己收藏里的几部、要看自己给的评分时，用 collections 带 ids，不要用 ranked 代替：个人评分只在收藏条目里。`;

const SHOW_CATALOG_TEXT = [SHOW_HEAD, ...SHOW_LIST, SHOW_RULES].join('\n');

const ANSWER_SHAPE_TEXT = `回答的形状：
- 第一段一句结论，直接回答用户问的。
- 需要展开时按对象分条：每条一句判断，紧跟这条自己的展示标记。
- 查询结果不会自动展示；不写标记就只有文字。
- 引用历史结果前先确认数据还在上下文里，不在就重新调用。
- 不写「我先查一下」「已取到」「已核对」这类过程说明。`;

/** 展示段：标记语法、意图清单与守恒规则。 */
export const SHOW_CATALOG: PromptSection = { tag: 'show_catalog', text: SHOW_CATALOG_TEXT };

/** 回答形状段：结论、逐条展开与展示的位置。 */
export const ANSWER_SHAPE: PromptSection = { tag: 'answer_shape', text: ANSWER_SHAPE_TEXT };
