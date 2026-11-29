# mcp/tools/relation：关系展开与血缘

> 覆盖 `bangumi/src/mcp/tools/relation/` ｜ 核对 2026-11-29

## 功能介绍

`expand_subject_relations` 与 `get_candidate_lineage` 背后的**分页状态机**（`relation-query.ts`，469 行）。关系图可能很大，所以按父节点进度逐层展开：每条边带来源与事实，候选集合按层合并去重。

`relation-contract.ts` 定义入参与输出（复用候选字段与覆盖 schema），两个工具文件只做入口。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/relation/lib/relation-query.ts` | `RelationQuery`：`RelationSnapshot` / `ParentProgress` / `edges` / `eligibleIds` / `loadFacts` | 改展开顺序与分页 |
| `bangumi/src/mcp/contract/relation/relation-contract.ts` | `relationInputSchema` / `relationValueSchema` / `checkRelationResponse` | 改关系入参与输出 |
| `bangumi/src/mcp/tools/relation/expand-subject-relations.ts` | `expand_subject_relations` 入口 | 改入口 |
| `bangumi/src/mcp/tools/relation/index.ts` | 子域出口 | 域外引用 |

## 规则

**1. 关系展开是逐层推进的，不要一次拉全图。**

- **规则**：按 `ParentProgress` 记录每个父节点已展开的边；`eligibleIds` 只放本轮允许展开的节点。
- **为什么**：一条作品链可以展开到几百个节点，一次拉全会撞上游分页与容量上限，还会让候选集合无法判断「哪一层已完整」。
- **后果**：展开到一半失败时，已读部分与未读部分混在一个集合里，模型据此得出的「相关作品」不可信。

**2. 血缘要能回答「这个候选是从哪条边来的」。**

- **规则**：`get_candidate_lineage` 复用候选集合的引用与覆盖，逐条给出边与来源工具。
- **为什么**：推荐结果若无法回溯，用户质疑「为什么推荐这个」时只能重查一遍。
- **后果**：血缘缺失后，展示组件无法标注来源，复核只能重跑整个展开。

**3. 关系输出复用候选契约，不另造一套字段。**

- **规则**：`relation-contract.ts` 直接引用 `candidate-contract.ts` 的字段与覆盖 schema。
- **为什么**：关系的结果最终也以候选行呈现；两套字段名会让展示层分叉。
- **后果**：关系结果无法直接喂给 `render_SubjectCards` 或 `prepare_candidate_output`。

## 边界

不覆盖：候选集合存储（[candidate](../candidate/index.md)）、作品详情（[subject](../subject/index.md)）、资源缓存（[resource](../resource/index.md)）。
