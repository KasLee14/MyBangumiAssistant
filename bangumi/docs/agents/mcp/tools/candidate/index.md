# mcp/tools/candidate：候选漏斗与稳定投影

> 覆盖 `bangumi/src/mcp/tools/candidate/` ｜ 核对 2026-11-29

## 功能介绍

「搜索/筛选得到的候选集合」这一路工具的状态机：候选怎么来（`funnel.ts`）、字段怎么筛（`candidate-contract.ts`）、集合怎么存与去重（`candidate-store.ts`）、怎么变成表格/卡片（`candidate-presentation.ts` / `candidate-output.ts`）。

核心概念：**候选集合是带版本的引用**（`CandidateSet` 的 `ref`），不是一次性的数组。后续筛选、展示、引用展开都基于同一个 `ref`，并逐项核对成员身份与事实版本。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/candidate/lib/funnel.ts` | 候选来源合并与筛选漏斗（579 行） | 改候选怎么产生 |
| `bangumi/src/mcp/contract/candidate/candidate-contract.ts` | 23 个 `CANDIDATE_FIELDS`、筛选 schema、`validateCandidateFilter` | 加候选字段、改筛选 |
| `bangumi/src/mcp/contract/candidate/candidate-store.ts` | 有界存储：`ref` 化、来源合并、coverage 依赖、`CandidateBinding` | 改集合存储 |
| `bangumi/src/mcp/contract/candidate/candidate-query.ts` | 候选查询与事实求值（`evaluateCandidateFacts`） | 改查询执行 |
| `bangumi/src/mcp/tools/candidate/lib/candidate-readers.ts` | 从上游原始响应提取候选事实 | 加上游字段映射 |
| `bangumi/src/mcp/tools/candidate/lib/candidate-presentation.ts` | 候选 → 表格行（`candidatePresentationSet` / `prepareCandidateTable`） | 改卡片/表格 |
| `bangumi/src/mcp/contract/candidate/candidate-presentation-contract.ts` | 展示字段与线上字节上限 | 改展示契约 |
| `bangumi/src/mcp/tools/candidate/lib/candidate-output.ts` | `candidate_output` 的输出装配 | 改输出 |
| `bangumi/src/mcp/contract/candidate/candidate-output-contract.ts` | 卡片字段与输出 schema | 改输出契约 |
| `bangumi/src/mcp/contract/candidate/person-candidates.ts` | 人物/角色候选（`AppearanceCoverage`） | 改人物候选 |
| `bangumi/src/mcp/tools/candidate/refine-subject-candidates.ts` | `refine_subject_candidates` 入口 | 改二次筛选 |
| `bangumi/src/mcp/tools/candidate/query-user-collections.ts` | `query_user_collections` 入口 | 改收藏候选 |
| `bangumi/src/mcp/tools/candidate/continue-subject-query.ts` | `continue_subject_query` 入口 | 改续接 |
| `bangumi/src/mcp/tools/candidate/get-candidate-coverage.ts` | 覆盖信息 | 查候选完整性 |
| `bangumi/src/mcp/tools/candidate/get-candidate-lineage.ts` | 候选血缘 | 查来源链 |
| `bangumi/src/mcp/tools/candidate/get-person-characters.ts` | 人物出场 | 查人物候选 |

## 规则

**1. 只组合本轮已核实的缓存，不把未完成工作集当完成。**

- **规则**：显式选择的候选成员逐项验证原窗口、当前结果成员、实际筛选条件与事实版本；其他成员未处理不阻断已核实的小范围展示；完整集合与准备快照仍须满足阶段、完成范围与覆盖守卫。
- **为什么**：候选集合可能只读了一部分（分页、预算耗尽），把它当完整集合会让模型宣称「共 N 条」而实际只看到一页。
- **后果**：统计与推荐结论系统性偏小，且用户无从判断。

**2. 字段纯投影只绑定真实 `resultRef`。**

- **规则**：完成的工作句柄只有在「资格完成、没有待核或剩余成员、与结果逐项同序、没有新筛选或 producer 选项」时，才能作为该结果的别名。
- **为什么**：否则未完成的工作集能借投影伪装成完成。
- **后果**：模型拿着别名去展示，展示的内容与已核实的集合不是同一批。

**3. 卡片封面只带同一候选行里已核实的缓存。**

- **规则**：未知封面不造地址；准备快照优先只传引用，完全相同的标题与布局可作为冗余剔除，成员与内容覆盖仍拒绝。
- **为什么**：造地址等于凭空生成外链，既可能 404 也可能指向非预期图片。
- **后果**：前端出现空白封面或错误图片，且来源无法追溯。

## 边界

不覆盖：关系展开（[relation](../relation/index.md)）、资源缓存与输出 schema（[resource](../resource/index.md)）、正文发布（[output/presentation](../../../output/presentation/index.md)）。
