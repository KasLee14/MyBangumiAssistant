# mcp/tools/subject：作品、章节、人物与角色

> 覆盖 `bangumi/src/mcp/tools/subject/` 与 `bangumi/src/mcp/tools/person/` ｜ 核对 2026-11-29

## 功能介绍

「实体读取」这一大块：作品（`subject/`）、章节、人物与角色（`person/`）。工具文件大多很薄（15-50 行），逻辑在三个共享模块里：输出规范化 `subject-output.ts`、上游响应归一 `canonical.ts`、日期与字段事实 `subject-facts.ts`；人物出场关系在 `person-characters.ts`。

它是 `resource/` 输出契约的上游：`subjectSummarySchema`、`checkSubjectResponse`、`SUBJECT_INCLUDES` 都被缓存资源与候选投影复用。

## 索引

### subject/

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/contract/subject/subject-output.ts` | 输出规范化与校验（451 行）：`subjectSummary` / `subjectDetails` / `subjectPage` / `checkOutput` / `SUBJECT_INCLUDES` | 改作品输出形状 |
| `bangumi/src/mcp/tools/subject/lib/canonical.ts` | 把 v0 / p1 两套命名收敛成宿主固定 DTO | 改上游字段映射 |
| `bangumi/src/mcp/contract/subject/subject-facts.ts` | 日期与时长事实（`normalizeCandidateDate` / `durationFacts`） | 改日期精度 |
| `bangumi/src/mcp/contract/subject/infobox-output.ts` | 信息栏的 `InfoboxPair` / `InfoboxItem` 校验 | 改信息栏 |
| `bangumi/src/mcp/tools/subject/search-subjects.ts` | `search_subjects` | 改全站搜索参数 |
| `bangumi/src/mcp/tools/subject/browse-subjects.ts` | `browse_subjects`（分类遍历） | 改浏览 |
| `bangumi/src/mcp/tools/subject/get-subject-*.ts` | 详情、图片、人物、角色、关联、版本 | 改单个读取 |
| `bangumi/src/mcp/tools/subject/get-episode-*.ts` | 章节详情与版本 | 改章节读取 |
| `bangumi/src/mcp/tools/subject/get-episodes.ts` | 章节列表 | 改章节列表 |
| `bangumi/src/mcp/tools/subject/get-daily-broadcast.ts` | 每日放送 | 改放送读取 |

### person/

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/contract/person/person-characters.ts` | 人物/角色出场关系（376 行）：`AppearanceMeaning` / `SubjectForm` / 覆盖证据 | 改出场关系 |
| `bangumi/src/mcp/tools/person/get-person-*.ts` | 详情、图片、作品、版本 | 改人物读取 |
| `bangumi/src/mcp/tools/person/get-character-*.ts` | 详情、图片、人物、作品、版本 | 改角色读取 |
| `bangumi/src/mcp/tools/person/search-persons.ts` / `search-characters.ts` | 人物/角色搜索 | 改搜索 |

## 规则

**1. 日期只保留来源已有的精度，不补造月日。**

- **规则**：`normalizeCandidateDate` 只接受 `YYYY` / `YYYY-MM` / `YYYY-MM-DD`，零值占位与非法日期视为未知。
- **为什么**：上游常有 `2024-01-00` 这类占位；补成 `2024-01-01` 会造出一个不存在的日期，并被候选筛选当真。
- **后果**：按日期筛选与排序会系统性错位，且错误值看起来完全合法。

**2. 字段命名在 `canonical.ts` 一次收敛。**

- **规则**：v0 与 p1 两套上游的字段差异只在这里翻译；工具文件与输出契约都假定已经是宿主 DTO。
- **为什么**：「两套命名 + 两套省略习惯」若散落在各工具，输出校验会按不同假设判断。
- **后果**：同一个字段在不同工具里含义不同，前端只能按工具名分支。

**3. `SUBJECT_INCLUDES` 是作品可读字段的唯一清单。**

- **规则**：`subject-output.ts` 的 `SUBJECT_INCLUDES` 决定一次详情能带哪些子结构；新增字段要同时进这里与输出 schema。
- **为什么**：缓存资源与候选投影都复用它，两处各写一份必然分叉。
- **后果**：新增字段在一处可见、另一处被校验拒绝。

## 边界

不覆盖：缓存与资源引用（[resource](../resource/index.md)）、候选漏斗（[candidate](../candidate/index.md)）、工具声明与模型 schema（[catalog](../../catalog/index.md)）。
