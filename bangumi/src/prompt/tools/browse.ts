/**
 * browse 工具契约
 *
 * 职责：browse 两种模式的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/browse/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** browse 的调用约定。 */
export const browseContract: ToolContract = {
  tag: 'browse_contract',
  readings: [
    '放送表模式没有分页：每天只给 limit 条，truncated=true 表示当日还有更多。',
    '放送表模式先看 asOf 与 season 是否与用户问的档期一致，不一致必须说明。',
    '放送表中 airDateRange 只表示表内条目的首播日期跨度，可能含旧作重播，不能当本季首播区间。',
    'hasMore=true 表示还有未取回条目：不要据此推断其余条目的名单、名次或另一份筛选榜单，要写就先按 nextOffset 续读。',
  ],
  display: '放送表写 [[view:calendar]]，只写档期与值得看的几天；分类浏览结果是一组作品，按作品列表写。',
  example: { mode: 'catalog', subject_type: 2, year: 2019, sort: 'rank', limit: 20 },
};
