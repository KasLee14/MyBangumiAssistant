/**
 * get_relations 工具契约
 *
 * 职责：get_relations 的视图、kind 组合与查询次数约束，调用后随结果披露。
 * 边界：只放文案；参数契约在 tools/impl，披露在 utils/agent/extension。
 */
import type { PromptSection } from '../../utils/contract/prompt.js';

const RELATIONS_CONTRACT_TEXT = `get_relations 返回作品列表、角色列表、人物列表或章节列表视图。
source_type="subject" 时 kind 取 relations、characters、persons、episodes；source_type="person" 时 kind 取 subjects、characters。kind=episodes 时 filter_role 不可用。
relation 描述的是关联条目相对于被查条目的关系：source_id=1424 的列表里，3774 的 relation=续集，表示 3774 是第一季的续集，不是第一季是续集。
同一目标只查直接关联一次；用户问「几季/系列构成」时，允许对直接续作再查一次关系确认剧场版/续作归属，不要沿关系链无限展开。
展示：关联作品或参与作品用 [[view:subject-list|...]]；角色用 character-list 或 subject-characters；Staff 用 person-list；章节用 episode-list。只引用回答需要的条目。`;

/** get_relations 的调用约定。 */
export const relationsContract: PromptSection = { tag: 'relations_contract', text: RELATIONS_CONTRACT_TEXT };
