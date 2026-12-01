/**
 * browse 工具契约
 *
 * 职责：browse 两种模式的视图与档期口径，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const BROWSE_CONTRACT_TEXT = `browse 的放送表模式没有分页：每天只给 limit 条，truncated=true 表示当日还有更多；回答前先看 asOf 与 season 是否与用户问的档期一致，不一致必须说明。airDateRange 只表示表内条目的首播日期跨度，可能含旧作重播，不能当本季首播区间。
分类浏览模式返回作品列表视图；month 必须与 year 同传，且必须带 subject_type。
展示：放送表用 [[view:calendar]]；分类浏览结果是一组作品，用 [[view:subject-list|...]]。放送表只写档期与值得看的几天。
示例：{"mode":"catalog","subject_type":2,"year":2019,"sort":"rank","limit":20}`;

/** browse 的调用约定。 */
export const browseContract: PromptSection = { tag: 'browse_contract', text: BROWSE_CONTRACT_TEXT };
