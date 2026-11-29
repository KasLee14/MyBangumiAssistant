# mcp/tools/resource：缓存资源、输出 schema 与投影

> 覆盖 `bangumi/src/mcp/tools/resource/` ｜ 核对 2026-11-29

## 功能介绍

「一次读取的结果如何变成可复查的引用」。读工具返回的值被存成 `CachedResource`（带 `resourceRef`、`sourceTool`、`accessContext`），后续展示、候选、写入核对都通过引用再读，而不是重新请求上游。

这一域同时是**输出契约的仓库**：`schemas/defs.ts`（共享 `$defs`）、`schemas/inputs.ts`（固定输入）、`schemas/outputs.ts`（固定输出）三份合起来是全部固定工具的 JSON Schema，`resource-schemas.ts` 只做再导出与后处理。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/contract/resource/resource-contract.ts` | `CachedResource` / `CachedResourceSelection` / `RESOURCE_REF_PATTERN` / 互斥信封 | 改引用形状 |
| `bangumi/src/mcp/tools/resource/lib/resource-store.ts` | 内存存储（默认 64 MiB 上限），原始响应单存 | 改容量与淘汰 |
| `bangumi/src/mcp/tools/resource/lib/cache.ts` | 轮次缓存：清缓存与代际递增的不变量 | 改缓存失效 |
| `bangumi/src/mcp/contract/resource/resource-schemas.ts` | 输入/输出 schema 的再导出面 | 改输出契约入口 |
| `bangumi/src/mcp/contract/resource/schemas/defs.ts` | 共享 `$defs`（账户、作品引用、章节、回执、页元） | 改公共子结构 |
| `bangumi/src/mcp/contract/resource/schemas/inputs.ts` | 固定工具输入 schema | 改输入契约 |
| `bangumi/src/mcp/contract/resource/schemas/outputs.ts` | 固定工具输出 schema | 改输出契约 |
| `bangumi/src/mcp/contract/resource/resource-output.ts` | 通用校验与取值（`record` / `positive` / `checkResourceResponse` / `entitySummary`） | 加输出校验 |
| `bangumi/src/mcp/tools/resource/lib/resource-decode.ts` | 完整现状解码（`collectionRecord` / `entityCollected` / `episodeStateData`） | 写入前核对现状 |
| `bangumi/src/mcp/contract/resource/resource-policy.ts` | 哪些工具算资源、字段白名单（`assertResourceFields`） | 加工具到资源集合 |
| `bangumi/src/mcp/contract/resource/resource-images.ts` | 五种图片尺寸与地址 schema | 改图片尺寸 |
| `bangumi/src/mcp/tools/resource/read-cached-resource.ts` | `read_cached_resource` 入口 | 改引用读取 |

## 规则

**1. 引用固定版本，读取返回副本。**

- **规则**：`CachedResource` 带 `schemaVersion` 与 `accessContext`；`ResourceStore` 只放内存，读取按引用返回副本。
- **为什么**：同一个引用被展示、候选、写入核对多处读取；返回同一对象会让一处修改污染另一处。
- **后果**：写入核对拿到的 before 与展示看到的值不同，误判「已变更」。

**2. 内部 RPC 用互斥信封，业务错误原样透传。**

- **规则**：`{ resource }` 与 `{ error }` 互斥；错误码、诊断与来源工具经校验后透传，不统一包装成权限问题。
- **为什么**：把「超时」包装成「没权限」，模型会去重新登录，而不是重试。
- **后果**：用户被要求重新登录一个本来正常的账户。

**3. schema 三份拆分后仍是一份契约。**

- **规则**：`defs.ts` / `inputs.ts` / `outputs.ts` 分工固定，`resource-schemas.ts` 只再导出并保持与拆分前一致的导出面。
- **为什么**：这三份是 `catalog` 派生与输出校验的共同来源；后处理放回 `resource-schemas.ts` 是为了让「形状」与「校验」分开。
- **后果**：在 `outputs.ts` 里写后处理逻辑，会让声明与校验两套口径。

## 边界

不覆盖：目录与 schema 派生（[catalog](../../catalog/index.md)）、业务分派与缓存调用点（[service](../../service/index.md)）、正文组件展开（[output/content](../../../output/content/index.md)）。
