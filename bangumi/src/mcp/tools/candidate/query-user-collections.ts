/**
 * query_user_collections 的声明与实现
 *
 * 职责：本工具的身份、输入契约与入口实现。
 * 边界：共享状态机仍由域模块提供，本文件只做入口与专属算法。
 */

import { closed, collectionType, dateRange, enumeration, id, subjectType, username } from '../../catalog/schema-kit.js';
import { readTool } from '../tool-kit.js';
import type { ToolExecute } from '../tool-kit.js';

export const definition = readTool({
  name: 'query_user_collections',
  description: "按账户和媒体采集连续收藏快照。后续需要多状态核对或排除时，省略collection_type取得全状态来源，再用filter.collection_types筛选当前层；仅需单状态最终列表时可用collection_type。候选模式用reference和必要fields，collectionRef复用完整收藏证据，resultRef为本层匹配集合。collection_ref冻结原来源状态范围，不能扩为其他状态，窄范围缺席不证明未收藏。日期筛选用开播日期，extra_subject_ids只保留用户明确补入的作品。本人覆盖私密记录，第三方仅公开；coverage.complete针对实际可见范围。",
  inputSchema: closed({
      username,
      subject_type: subjectType,
      collection_type: collectionType,
      air_date: dateRange,
      sort: enumeration(["date_desc", "date_asc"], "string", {
        default: "date_desc",
      }),
      extra_subject_ids: {
        type: "array",
        maxItems: 100,
        uniqueItems: true,
        items: id,
        default: [],
      },
    }, ["username", "subject_type", "air_date"]),
});


export const execute: ToolExecute = async (ctx, args, context, signal) =>
  args.result_mode === 'candidates'
    ? ctx.queryCollectionCandidates(args, context, signal)
    : ctx.queryCollections(args, context, signal);
