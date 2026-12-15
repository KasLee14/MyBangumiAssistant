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

/** 意图清单：名字与示例都来自跨端契约，顺序即提示词顺序 */
const SHOW_LIST = SHOW_INTENTS.map(intent => {
  const spec = SHOW_SPECS[intent];
  return `- ${intent}（${spec.label}） ${spec.example}`;
});

const SHOW_RULES = `仅引用本轮取到的结果和 ID。档案、评论、放送先查对应工具。资源用 releases，bgm 为作品 ID，ids 取本次筛选的 releaseId。`;

const SHOW_CATALOG_TEXT = [SHOW_HEAD, ...SHOW_LIST, SHOW_RULES].join('\n');

const ANSWER_SHAPE_TEXT = `正文写判断和差异，卡片展示细节，勿重复名单。并列时每条判断后紧跟对应标记，标记不单独占一个列表项，有序列表插入卡片后继续递增编号。横向比较才汇总。筛选只展示命中项。`;

/** 展示段：标记语法、意图清单与守恒规则。 */
export const SHOW_CATALOG: PromptSection = { tag: 'show_catalog', text: SHOW_CATALOG_TEXT };

/** 回答形状段：正文与展示的分工、分条时机与过程说明禁令。 */
export const ANSWER_SHAPE: PromptSection = { tag: 'answer_shape', text: ANSWER_SHAPE_TEXT };
