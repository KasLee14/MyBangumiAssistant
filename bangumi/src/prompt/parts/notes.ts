/**
 * 结果驱动的动态提示词
 *
 * 职责：按工具结果追加的短提示；目前只有 search 的未取回提示。
 * 边界：只放文案与触发判断；注入在 utils/agent/extension/disclosure。
 */
import type { PromptNoteRule } from '../../utils/contract/prompt.js';

/** 取普通对象，非对象给空对象 */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** search 未取回条目：只在还有下一页时提示不要推断其余条目 */
const SEARCH_PAGE_NOTE: PromptNoteRule = {
  tag: 'search_page_note',
  tool: 'search',
  condition: '结果里 page.hasMore = true，且 page.returnedCount 是数字',
  when: { field: 'page.hasMore', equals: true },
  text: (result) => {
    const page = record(result['page']);
    const returned = page['returnedCount'];
    if (typeof returned !== 'number' || !Number.isFinite(returned)) return '';
    return `本次只返回 ${returned} 条；其余条目未查看，不要推断其类型或内容。`;
  },
};

/** 全部动态段：按工具名匹配，命中即追加 */
export const PROMPT_NOTES: readonly PromptNoteRule[] = [SEARCH_PAGE_NOTE];
