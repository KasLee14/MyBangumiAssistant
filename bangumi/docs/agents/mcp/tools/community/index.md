# mcp/tools/community：社区只读内容

> 覆盖 `bangumi/src/mcp/tools/community/` ｜ 核对 2026-11-29

## 功能介绍

吐槽箱、评论、讨论版主题与回复、日志与日志回复，以及「读一整段社区正文」的 `read_community_content`。8 个工具文件都很薄，逻辑在 `community-service.ts`（310 行）：按 `kind` 决定上游路径、规范化元数据、把正文存成可按引用回读的快照。

社区内容是**公开只读**：`access: 'public'`，但仍按当前账户权限读取（登录后可见范围与匿名不同），默认值在严格验证后由宿主补齐。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/community/lib/community-service.ts` | 上游调用、正文切片、快照存储（`StoredRow` / `Stored`） | 改社区读取与正文分页 |
| `bangumi/src/mcp/tools/community/lib/community-schemas.ts` | 工具声明、`isCommunityTool`、输出 schema、`COMMUNITY_MAX_RESULT_CHARS` | 加社区工具 |
| `bangumi/src/mcp/tools/community/lib/community-output.ts` | 输出校验（`checkCommunityResponse`） | 改输出契约 |
| `bangumi/src/mcp/tools/community/lib/community-kit.ts` | 社区 schema 原语与引用格式常量 | 改字段形状 |
| `bangumi/src/mcp/tools/community/lib/community-execute.ts` | 工具入口：附加访问上下文后调用读取器 | 改入口 |
| `bangumi/src/mcp/tools/community/get-subject-comments.ts` | 吐槽箱 | 改吐槽箱读取 |
| `bangumi/src/mcp/tools/community/get-subject-reviews.ts` | 评论 | 改评论读取 |
| `bangumi/src/mcp/tools/community/get-subject-topics.ts` | 讨论版主题列表 | 改主题列表 |
| `bangumi/src/mcp/tools/community/get-subject-topic-details.ts` | 主题详情 | 改主题详情 |
| `bangumi/src/mcp/tools/community/get-subject-topic-replies.ts` | 主题回复 | 改回复读取 |
| `bangumi/src/mcp/tools/community/get-blog-details.ts` | 日志详情 | 改日志 |
| `bangumi/src/mcp/tools/community/get-blog-comments.ts` | 日志回复 | 改日志回复 |
| `bangumi/src/mcp/tools/community/read-community-content.ts` | `read_community_content`：按引用读正文 | 改正文引用读取 |

## 规则

**1. 长正文不进列表结果，按引用另读。**

- **规则**：列表工具只返回元数据与摘要；正文存成快照，用 `read_community_content` 按引用分段读。单次结果上限 `COMMUNITY_MAX_RESULT_CHARS = 20_000`。
- **为什么**：一页吐槽箱可能上千条，正文全塞进结果会撞上下文与容量上限。
- **后果**：列表结果被截断时，模型会以为「只有这些」，而实际是被容量砍掉。

**2. 不可见内容要如实标注原因，不要当空洞。**

- **规则**：`StoredRow` 的状态区分 `available` / `unavailable` / `unsupported_shape`，原因分 `hidden` / `not_exposed`。
- **为什么**：社区内容可因权限、删除或结构变化而不可读；把它当「没有」会让模型编造缺失结论。
- **后果**：用户以为某作品没有评论，实际是当前账户看不到。

**3. 仓库里没有社区写入。**

- **规则**：社区域只有读取工具；本应用对社区的写入不通过 MCP 工具，社区工具全部 `access: 'public'` 且只读。
- **为什么**：写入授权只覆盖收藏、章节进度与目录（见 [write](../write/index.md) 的 14 个固定写工具）。
- **后果**：误以为有社区写能力，会写出永远不存在的工具名。

## 边界

不覆盖：正文的组件化呈现（[output/presentation](../../../output/presentation/index.md)）、上游传输（[upstream](../../upstream/index.md)）、缓存资源（[resource](../resource/index.md)）。
