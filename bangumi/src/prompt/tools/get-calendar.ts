/**
 * get_calendar 工具契约
 *
 * 职责：每日放送的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/get-calendar/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_calendar 的调用约定。 */
export const getCalendarContract: ToolContract = {
  tag: 'get_calendar_contract',
  readings: [
    '放送表没有分页：每天只给 limit 条，truncated=true 表示当日还有更多。',
    'days 是整个档期：问「今天、某一天」时按 weekday 只展示那一天，问「这周、本季」才展示整周。',
    '先看 asOf 与 season 是否与用户问的档期一致，不一致必须说明。',
    'airDateRange 只表示表内条目的首播日期跨度，可能含旧作重播，不能当本季首播区间。',
  ],
  example: { weekday: 4, limit: 20 },
};
