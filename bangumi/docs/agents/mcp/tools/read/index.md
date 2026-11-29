# mcp/tools/read：账户、收藏、浏览与只读恢复

> 覆盖 `bangumi/src/mcp/tools/read/` ｜ 核对 2026-11-29

## 功能介绍

只读查询与读失败恢复。12 个工具文件是**入口**（身份、输入契约、专属整形），共享状态机在各自模块：收藏窗口 `collection-reader.ts`、账户读取 `account-read.ts`、日期浏览 `browse-date.ts`、读失败重规划 `read-recovery.ts`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/read/lib/collection-reader.ts` | 收藏窗口：`CollectionReadBinding`、分页与来源合并 | 改「我的收藏」读取 |
| `bangumi/src/mcp/contract/read/collection-query.ts` | 收藏筛选与日期边界（`fullDate` / `dateMatches` / `DateBounds`） | 改筛选语义 |
| `bangumi/src/mcp/contract/read/collection-query-input.ts` | 固定纠参反馈（`collectionQueryInputIssue`） | 改「缺少 filter」这类提示 |
| `bangumi/src/mcp/tools/read/lib/account.ts` | 账户读取：收藏、章节、目录、关联条目的规范化 | 改本人数据读取 |
| `bangumi/src/mcp/contract/read/account-read.ts` | 账户侧上游读取与 `normalizeSubject` | 改账户来源 |
| `bangumi/src/mcp/contract/read/browse-date.ts` | 放送/发售日期的类目字段与证据 | 改日期浏览 |
| `bangumi/src/mcp/tools/read/lib/pages.ts` | 上游分页契约：数量、范围、总数自洽 | 改分页校验 |
| `bangumi/src/mcp/tools/read/lib/read-routing.ts` | 按固定工具参数规划来源（v0 / p1 / community） | 改来源选择 |
| `bangumi/src/mcp/contract/read/read-recovery.ts` | 读失败的错误分层与重规划（临时性/能力/认证三类集合） | 改读失败恢复 |
| `bangumi/src/mcp/contract/read/read-context.ts` | `McpReadContext`（`turnId`，只由宿主给） | 改读上下文 |
| `bangumi/src/mcp/tools/read/lib/read-helpers.ts` | 13 个只读工具的入口逻辑 | 加入口整形 |
| `bangumi/src/mcp/tools/read/lib/dispatch.ts` | 读分派：校验参数 → 规划来源 → 执行 | 改读路径 |
| `bangumi/src/mcp/contract/read/episode-progress.ts` | 章节进度上限与「看到第几集」判定 | 改进度语义 |
| `bangumi/src/mcp/contract/read/continuation-contract.ts` | `continue_subject_query` 的续接契约 | 改续接 |
| `bangumi/src/mcp/tools/read/get-*.ts` | 12 个具体只读工具（用户、收藏、目录、头像、单集） | 改单个工具 |

## 规则

**1. 默认公开读取，不因为本机有登录就改来源。**

- **规则**：`read-routing.ts` 只按固定工具参数规划来源（`v0` / `p1` / `community`）；有本地登录不改变默认公开读取，需要账户才走账户源。
- **为什么**：来源决定了 NSFW 可见范围与字段集合；按「本机有没有登录」切换会让同一查询在不同机器上结果不同。
- **后果**：用户以为在看公开数据，实际混入账户私有字段，或反过来。

**2. 分页只判断「这一页可不可信」，不决定要不要继续读。**

- **规则**：`pages.ts` 只核对数量、范围与总数自洽；是否继续由调用方与模型决定。
- **为什么**：分页状态若藏在 `pages.ts`，候选漏斗与收藏窗口会各自维护一份进度。
- **后果**：两处进度不一致时，会漏读或多读一页，且错误表现为「数据不全」。

**3. 读失败按错误类别重规划，不重试所有错误。**

- **规则**：`read-recovery.ts` 把错误分成临时性（超时、网络、429、502/503/504）、能力（NSFW 不可用、范围不匹配）、认证（未登录、过期、401/403、账户变化）三类；临时性才沿用余下预算重试，认证类要重新登录。
- **为什么**：对 401 反复重试只会浪费预算，且掩盖真正原因。
- **后果**：预算耗尽在一次注定失败的请求上，用户看到「重试多次仍失败」。

## 边界

不覆盖：候选漏斗（[candidate](../candidate/index.md)）、关系展开（[relation](../relation/index.md)）、写入（[write](../write/index.md)）、工具声明与 schema（[catalog](../../catalog/index.md)）。
