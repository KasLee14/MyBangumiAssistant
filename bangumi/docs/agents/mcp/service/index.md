# mcp/service：业务分派、缓存与响应校验

> 覆盖 `bangumi/src/mcp/service.ts` ｜ 核对 2026-11-29

## 功能介绍

本地 MCP 服务的**唯一业务实现**（989 行，不要通读）。三层分派：`call` → `callScoped` → `dispatch`。校验参数后查 `tools/index.ts` 的 `EXECUTORS` / `WRITE_EXECUTORS` 执行，再统一做输出契约校验、完整值投影与轮次缓存。

它是「工具声明」与「真实执行」之间的中间层：声明在 `tools/<域>/<工具>.ts`，上游在 `tools/upstream/transport.ts`，这里只负责串起来并按账户/轮次/NSFW 范围把关。

## 索引

按 grep 定位，不要通读：

| 想找什么 | grep 什么 |
|---|---|
| 三层分派本体 | `private async dispatch`、`callScoped` |
| 候选漏斗相关分派 | `executeCandidates`、`refineCandidates`、`recallCandidates`、`queryCollectionCandidates` |
| 写入分派与门槛 | `private async write(`、`writePrepared`、`gateNsfw`、`candidateBinding` |
| 缓存与完整值 | `ResourceCache`、`cachedResourceSelection`、`completeResourceResult` |
| 输出校验 | `assertResourceFields`、`completeSubjectPageResource`、`checkResourceResponse` |
| 模型侧字段投影 | `projectModelResult` |

## 规则

**1. 输出契约校验在 service，不在各工具文件里重复。**

- **规则**：工具文件只返回上游值；`service.ts` 用 `checkOutput` / `checkSubjectResponse` / `checkResourceResponse` / `checkCommunityResponse` 统一校验并构造宿主要求的形状。
- **为什么**：工具文件数量多（71 个），校验器集中才能保证同一类错误码（`MCP_INVALID_RESULT` 等）一致。
- **后果**：各工具各自校验会产出不同的错误码与文案，前端只能按字符串猜。

**2. 读作用域绑定当前轮次、账户与 NSFW 范围。**

- **规则**：`callScoped` 接收宿主传入的读作用域；缓存引用也带 `accessContext`，跨账户或跨范围不能复用。
- **为什么**：同一个 `resourceRef` 若在换账户后仍可读，会泄漏上一个账户的私有收藏。
- **后果**：范围校验缺失时，NSFW 与私有数据会跟着引用走。

**3. 完整值只在服务内存，引用按版本固定。**

- **规则**：`ResourceStore` 只放内存，引用固定版本，读取返回副本；原始响应单独存且同样带上下文。
- **为什么**：引用要能被反复读而不被后续写入污染；落盘会把用户的私有数据写进磁盘。
- **后果**：引用不固定版本时，展示与回读会拿到两个不同时刻的值，写入核对误判。

## 边界

不覆盖：工具声明与 schema 派生（[catalog](../catalog/index.md)）、各域实现（[tools](../tools/index.md)）、上游网络（[tools/upstream](../tools/upstream/index.md)）、写入授权（[tools/write](../tools/write/index.md)）。
