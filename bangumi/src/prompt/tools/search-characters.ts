/**
 * search_characters 工具契约
 *
 * 职责：角色搜索的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/search-characters/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** search_characters 的调用约定。 */
export const searchCharactersContract: ToolContract = {
  tag: 'search_characters_contract',
  readings: [
    'page.total 只是估计值（totalKind=estimated），只表示还有未取回的条目；不要据此推断剩余条目。',
    '需要更多时沿 page.nextOffset 续读；未续读就写「其余未查看」。',
    '角色重名很常见：同名条目要按所属作品判断，结果里没有作品时说明「未取到所属作品」。',
    '只有 0 结果或用户明确要更多时才换关键词重搜。',
  ],
  example: { keyword: '凉宫春日', limit: 20 },
};
