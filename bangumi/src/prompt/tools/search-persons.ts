/**
 * search_persons 工具契约
 *
 * 职责：人物搜索的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/search-persons/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** search_persons 的调用约定。 */
export const searchPersonsContract: ToolContract = {
  tag: 'search_persons_contract',
  readings: [
    'page.total 只是估计值（totalKind=estimated），只表示还有未取回的条目；不要据此推断剩余条目。',
    '需要更多时沿 page.nextOffset 续读；未续读就写「其余未查看」。',
    'career 是职业筛选，命中的条目可能同时有多个职业；不要据此断言某人只做这一行。',
    '只有 0 结果或用户明确要更多时才换关键词重搜。',
  ],
  example: { keyword: '花泽香菜', career: ['seiyu'], limit: 20 },
};
