# mcp/tools：8 个实现域

> 覆盖 `bangumi/src/mcp/tools/` ｜ 核对 2026-11-29

## 功能介绍

71 个工具按域分目录，每个工具一个文件，导出 `definition` 与 `execute`；`bangumi/src/mcp/tools/index.ts` 把 71 个声明收束成 `TOOLS`，并登记 `EXECUTORS` / `WRITE_EXECUTORS`。`tool-kit.ts` 提供声明工厂（`readTool` / `writeTool` / `accountReadTool`）与入口类型，**不含任何具体工具**。

**目录约定**：`<域>/*.ts`（除 `index.ts`）只放工具文件——每个文件都导出 `definition`；只被本域使用的支撑模块（状态机、落盘 IO、工具函数）放 `<域>/lib/`；被两个及以上目录引用的契约与 schema 在 [contract](../contract/index.md)，不留在域内。`bridge/`、`upstream/`、`contract/` 已上提到 `mcp/` 一级，不再是 `tools/` 的子目录。

共享状态机不在这里，而在各域：候选漏斗在 `candidate/`，关系分页在 `relation/`，社区读取在 `community/`，写入边界在 `write/`。

## 索引

| 域 | 它是什么 | 文档 |
|---|---|---|
| `read/` | 账户、收藏、浏览日期、只读恢复 | [read](read/index.md) |
| `candidate/` | 候选漏斗、字段契约、稳定投影、封面 | [candidate](candidate/index.md) |
| `subject/` | 作品、章节、信息栏、规范化 | [subject](subject/index.md) |
| `person/` | 人物、角色、出场关系 | [subject](subject/index.md) |
| `relation/` | 关系展开与血缘（分页状态机） | [relation](relation/index.md) |
| `community/` | 吐槽箱、评论、目录、日志（只读） | [community](community/index.md) |
| `resource/` | 缓存资源、输出 schema、图片尺寸、成员策略 | [resource](resource/index.md) |
| `write/` | 计划、授权、确认、执行、回读、额度、账本 | [write](write/index.md) |
| `tool-kit.ts` | 声明工厂与 `ToolContext` | 加工具时先看 |

## 跨域契约

契约与输出 schema 现在在 `mcp/contract/`，完整索引与落位规则见 [contract](../contract/index.md)。下面只列最常被查的几项：

| 文件 | 它是什么 |
|---|---|
| `bangumi/src/mcp/contract/access-context.ts` | 一次读写在什么账户、什么 NSFW 范围、哪个来源下发生；`withAccessContext` 把访问证据嵌进成功结果 |
| `bangumi/src/mcp/contract/write-guard.ts` | `McpWriteGuard`：绑定账户、目标基线、已核对快照、批次快照；只由宿主授权链路构造，经 `_meta` 传递 |
| `bangumi/src/mcp/contract/batch-context.ts` | `McpBatchScope`（prepare / submit / verify / close）与 `batchPreparation` |
| `bangumi/src/mcp/contract/prepared.ts` | `PreparedBaseline`：宿主在写入前核对的现状快照（收藏、章节状态） |
| `bangumi/src/mcp/contract/search-coverage.ts` | `NsfwQueryMode` / `QueryCoverage`：全站查询的可见范围与固定限制 |
| `bangumi/src/mcp/contract/value.ts` | 响应形状助手：必须是对象、必须是正整数 ID、去 `undefined` |

## 规则

**1. 域内文件互相直接引用，跨域走子域 `index.ts`。**

- **规则**：每个域目录的 `index.ts` 只 re-export，是该域唯一跨层出口；子域内部文件之间直接引用，不绕 barrel。
- **为什么**：`index.ts` 的注释都是「避免 barrel 在成环目录间放大初始化顺序风险」。
- **后果**：内部也走 barrel 会把域内初始化顺序拉成隐式依赖。

**2. 契约先看 `contract/`，不要各域自造一份。**

- **规则**：访问上下文、写入 guard、批次、快照、查询覆盖五类东西只在 `contract/` 定义；域内只消费。
- **为什么**：这些形状同时被模型参数、宿主 `_meta`、输出校验三处使用，各写一份必然漂移。
- **后果**：契约分叉后，写入链路的核对与输出校验会各按一套理解执行。

**3. 加工具时声明与执行器两处登记。**

- **规则**：`bangumi/src/mcp/tools/index.ts` 的 import、`all` 数组、`EXECUTORS`（写工具 `WRITE_EXECUTORS`）各一行。
- **为什么**：`EXECUTORS` 是 `service.ts` 唯一的分派表，漏登记时工具存在但调用报未知工具。
- **后果**：漏一行等于工具半残，且报错指向 `dispatch` 而不是漏登记的声明。

## 边界

不覆盖：模型可见的工具装配（在 `agent/extension/tools/`）、目录与 schema 派生（[catalog](../catalog/index.md)）。
