/**
 * browse_subjects 工具契约
 *
 * 职责：分类浏览的数据口径与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/browse-subjects/schema.ts。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** browse_subjects 的调用约定。 */
export const browseSubjectsContract: ToolContract = {
  tag: 'browse_subjects_contract',
  readings: [
    'page.total 在分类浏览里是精确值（totalKind=exact）；不要与搜索的估计值混为一谈。',
    'hasMore=true 表示还有未取回条目：不要据此推断其余条目的名单、名次或另一份筛选榜单，要写就先按 nextOffset 续读。',
    'cat、series、platform 只在对应作品类型下有效；类型不匹配时上游会忽略这些参数。',
    'month 必须与 year 一起给；只给 year 表示整年。',
  ],
  example: { subject_type: 2, year: 2019, sort: 'rank', limit: 20 },
};
