# mcp/tools/bridge：stdio 子进程与 Pi 桥接

> 覆盖 `bangumi/src/mcp/tools/bridge/` ｜ 核对 2026-11-29

## 功能介绍

宿主的工具调用与本地 MCP 子进程之间的这一段：

- `client.ts`（345 行）：`LocalMcpClient` 以 `process.execPath` + `new URL('./server.js', import.meta.url)` 起子进程（即 `dist/src/mcp/tools/bridge/server.js`），管连接、缓存 RPC、写入 guard。
- `server.ts`（121 行）：子进程侧的 stdio MCP 服务，`writeGuard` 校验 `_meta` 里的宿主授权。
- `pi-tools.ts`（125 行）：把 MCP 工具包成 Pi `ToolDefinition`，做输入/输出校验与错误分类。
- `model-projection.ts`（191 行）：决定模型能看到结果里的哪些字段（`identityProjectionKeys`、`assertResourceFields`）。

**这一段读的是 `dist` 产物**：改 `src/mcp/**` 不重建，模型手里的还是旧实现。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/bridge/client.ts` | `LocalMcpClient`：起子进程、调用、缓存 RPC、`McpCallClient` 类型 | 改连接与调用 |
| `bangumi/src/mcp/tools/bridge/server.ts` | 子进程入口：列工具、调工具、`writeGuard` | 改子进程行为 |
| `bangumi/src/mcp/tools/bridge/pi-tools.ts` | `createReadTools` / `McpWriteHandler`：Pi 工具包装与错误分类 | 改模型侧工具 |
| `bangumi/src/mcp/tools/bridge/model-projection.ts` | 模型可见字段投影（`projectModelResult`） | 改模型能看到的字段 |
| `bangumi/src/mcp/tools/bridge/index.ts` | 子域出口（client / model-projection / pi-tools） | 域外引用 |

## 规则

**1. 改 `src/mcp/**` 必须重建子进程产物。**

- **规则**：`LocalMcpClient` 默认起 `dist/src/mcp/tools/bridge/server.js`；改完跑 `npm run build` 再重启宿主。
- **为什么**：子进程读产物，不读源码；不重建不会报错，只会继续用旧实现。
- **后果**：改了工具逻辑却看不到任何变化，排查方向会全错。

**2. 写工具的 guard 在子进程侧再校验一次。**

- **规则**：`server.ts` 的 `writeGuard` 要求请求 `_meta` 带 `bangumi/guard`，缺失即 `AUTHORIZATION_REQUIRED`；`client.ts` 与 `service.ts` 各有一道。
- **为什么**：宿主边界在父进程，子进程是独立进程；只在父进程检查，等于给直接调用子进程留了后门。
- **后果**：绕过宿主授权的写入可以直达上游。

**3. 模型只看投影后的字段，原始结果不直接进模型。**

- **规则**：`projectModelResult` 按 `identityProjectionKeys` 与 `assertResourceFields` 裁剪；完整值留在缓存供展示与核对。
- **为什么**：完整输出含大量内部字段与长文本，直接塞给模型会吃掉上下文，还会诱导模型复述内部结构。
- **后果**：上下文被无关字段占满，或模型按内部字段名编造用户可见内容。

## 边界

不覆盖：业务分派（[service](../../service/index.md)）、目录与 schema（[catalog](../../catalog/index.md)）、上游 HTTP（[upstream](../upstream/index.md)）、Pi 工具注册表（`agent/extension/tools/`）。
