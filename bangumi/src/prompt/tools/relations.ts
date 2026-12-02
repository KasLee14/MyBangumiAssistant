/**
 * get_relations 工具契约
 *
 * 职责：get_relations 的数据口径、展示补充与调用示例，调用后随结果披露。
 * 边界：只放约定；参数在 tools/impl/read/relations/schema.ts，披露在 utils/agent/extension。
 */
import type { ToolContract } from '../../utils/contract/prompt.js';

/** get_relations 的调用约定。 */
export const relationsContract: ToolContract = {
  tag: 'relations_contract',
  readings: [
    'relation 描述的是关联条目相对于被查条目的关系：source_id=1424 的列表里，3774 的 relation=续集，表示 3774 是第一季的续集，不是第一季是续集。',
    '同一目标只查直接关联一次；用户问「几季/系列构成」时，允许对直接续作再查一次关系确认剧场版/续作归属，不要沿关系链无限展开。',
  ],
  display: '按要展示的实体写一行标记，只引用回答需要的条目。',
  example: { source_type: 'subject', source_id: 1424, kind: 'relations' },
};
