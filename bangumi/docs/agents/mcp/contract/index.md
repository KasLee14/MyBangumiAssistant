# mcp/contract：跨域契约与输出投影

> 覆盖 `bangumi/src/mcp/contract/` ｜ 核对 2026-11-29

## 功能介绍

MCP 层的**公共契约层**：被两个及以上目录引用的接口、schema、DTO、输出投影与无副作用的判定都放这里。`catalog`、`bridge`、`upstream`、`service.ts` 与 8 个业务域都依赖它，它本身只依赖 `support/` 与 `catalog/` 的纯 schema 原语。

这些文件原先分散在 `tools/<域>/lib/` 下——放回任何一个业务域都会让其他层反向依赖那个域。上提之后，依赖方向固定为「业务域 / 接入层 → contract → support」。

**不在这里**：工具声明（`tools/<域>/*.ts`）、注册清单与工具声明派生（`tools/community/lib/community-schemas.ts`）、只被单域使用的状态机与落盘 IO（各域 `lib/`）。

## 索引

### 宿主信封与名单

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/access-context.ts` | 一次读写在什么账户、什么 NSFW 范围、哪个来源下发生；`withAccessContext` 把访问证据嵌进成功结果 |
| `bangumi/src/mcp/contract/write-guard.ts` | `McpWriteGuard`：绑定账户、目标基线、已核对快照、批次快照；只由宿主授权链路构造，经 `_meta` 传递 |
| `bangumi/src/mcp/contract/batch-context.ts` | `McpBatchScope`（prepare / submit / verify / close）与 `batchPreparation` |
| `bangumi/src/mcp/contract/prepared.ts` | `PreparedBaseline`：宿主在写入前核对的现状快照（收藏、章节状态） |
| `bangumi/src/mcp/contract/search-coverage.ts` | `NsfwQueryMode` / `QueryCoverage`：全站查询的可见范围与固定限制 |
| `bangumi/src/mcp/contract/value.ts` | 响应形状助手：必须是对象、必须是正整数 ID、去 `undefined` |
| `bangumi/src/mcp/contract/community-names.ts` | 8 个社区工具的名字与 `isCommunityTool`，供目录、桥接与输出校验共用 |

### 候选与输出

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/candidate/candidate-contract.ts` | 23 个候选字段、筛选 schema 与 `validateCandidateFilter` |
| `bangumi/src/mcp/contract/candidate/candidate-store.ts` | 候选集合的有界存储、来源合并与 `CandidateBinding` |
| `bangumi/src/mcp/contract/candidate/candidate-query.ts` | 候选查询与事实求值（`evaluateCandidateFacts`） |
| `bangumi/src/mcp/contract/candidate/candidate-output-contract.ts` | 候选输出的字段与 schema |
| `bangumi/src/mcp/contract/candidate/candidate-presentation-contract.ts` | 候选表格的展示字段与线上字节上限 |
| `bangumi/src/mcp/contract/candidate/person-candidates.ts` | 人物/角色候选与出场覆盖证据 |

### 作品、人物、关系

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/subject/subject-output.ts` | 作品输出规范化与校验：`subjectSummary` / `subjectDetails` / `checkOutput` / `SUBJECT_INCLUDES` |
| `bangumi/src/mcp/contract/subject/infobox-output.ts` | 信息栏的 `InfoboxPair` / `InfoboxItem` 校验 |
| `bangumi/src/mcp/contract/subject/subject-facts.ts` | 日期与时长事实（`normalizeCandidateDate` / `durationFacts`） |
| `bangumi/src/mcp/contract/person/person-characters.ts` | 人物/角色出场关系与覆盖证据 |
| `bangumi/src/mcp/contract/relation/relation-contract.ts` | 关系展开的入参、输出与 `checkRelationResponse` |

### 读取与恢复

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/read/collection-query.ts` | 收藏筛选与日期边界（`fullDate` / `dateMatches`） |
| `bangumi/src/mcp/contract/read/collection-query-input.ts` | 固定纠参反馈 |
| `bangumi/src/mcp/contract/read/account-read.ts` | 账户侧上游读取与 `normalizeSubject` |
| `bangumi/src/mcp/contract/read/browse-date.ts` | 放送/发售日期的类目字段与证据 |
| `bangumi/src/mcp/contract/read/continuation-contract.ts` | `continue_subject_query` 的续接契约 |
| `bangumi/src/mcp/contract/read/episode-progress.ts` | 章节进度上限与「看到第几集」判定 |
| `bangumi/src/mcp/contract/read/read-context.ts` | `McpReadContext`（`turnId`，只由宿主给） |
| `bangumi/src/mcp/contract/read/read-recovery.ts` | 读失败的错误分层与重规划 |

### 资源与写入回执

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/resource/resource-contract.ts` | `CachedResource`、`CachedResourceSelection`、互斥信封 |
| `bangumi/src/mcp/contract/resource/resource-output.ts` | 只读结果的通用校验与取值 |
| `bangumi/src/mcp/contract/resource/resource-schemas.ts` | 输入/输出 schema 的再导出面 |
| `bangumi/src/mcp/contract/resource/resource-policy.ts` | 哪些工具算资源、字段白名单 |
| `bangumi/src/mcp/contract/resource/resource-images.ts` | 五种图片尺寸与地址 schema |
| `bangumi/src/mcp/contract/resource/schemas/defs.ts` | 共享 `$defs`（账户、作品引用、章节、回执、页元） |
| `bangumi/src/mcp/contract/resource/schemas/inputs.ts` | 固定工具输入 schema |
| `bangumi/src/mcp/contract/resource/schemas/outputs.ts` | 固定工具输出 schema |
| `bangumi/src/mcp/contract/write/submission.ts` | `SubmissionTracker`：每个网络阶段的真实投递事实 |

## 规则

**1. 新增契约先看引用数，再决定放哪。**

- **规则**：被两个及以上目录引用（catalog、bridge、upstream、service、多个业务域）的接口、schema、DTO 放这里；只被一个域内部引用的留在该域 `lib/`。
- **为什么**：放进业务域等于让其他层反向依赖那个域；上提一次，依赖方向就固定成「使用方 → contract」。
- **后果**：放回域内的契约会让下一次改动重新牵出跨域依赖，`check-structure` 的 `MCP_EDGES` 也会多出一条本不该有的边。

**2. 这里只放契约、投影与无副作用判定。**

- **规则**：允许 schema、类型、纯函数、查表与投影；不允许工具声明、注册清单（需要 import 工具文件）、落盘 IO、进程/网络副作用。
- **为什么**：`community-schemas.ts` 就是反例——它同时含契约常量与「遍历 8 个工具声明派生 outputSchema」，后者属于注册派生，只能留在工具侧。
- **后果**：一旦这里 import 工具文件，就形成 `工具 → contract → 工具` 的环。

**3. 改输出 schema 必须重生成 `mcp.md`。**

- **规则**：改这里的任何输入/输出 schema 后，`npm run build` 再 `node scripts/sync-mcp-doc.mjs`（或 `--check`）。
- **为什么**：`mcp.md` 从 `dist` 的 `TOOL_DEFINITIONS` 与 `BATCH_INPUT_SCHEMA` 渲染，schema 是它的唯一输入。
- **后果**：字段表静默停在旧版本，且没有测试会发现。

## 边界

不覆盖：工具声明与业务域实现（[tools](../tools/index.md)）、目录注册与模型投影派生（[catalog](../catalog/index.md)）、stdio 桥接（[bridge](../bridge/index.md)）、上游 HTTP（[upstream](../upstream/index.md)）。
