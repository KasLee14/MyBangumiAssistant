# mcp：本地 MCP 工具层总览

> 覆盖 `bangumi/src/mcp/` ｜ 核对 2026-11-29

## 功能介绍

71 个底层 Bangumi 工具的实现层，跑在**独立 stdio 子进程**里（由 `mcp/bridge/client.ts` 的 `LocalMcpClient` 起 `dist/src/mcp/bridge/server.js`）。`mcp/` 一级只放基础设施，业务域在 `tools/`：

- `catalog/`：工具目录、契约与派生（哪些工具存在、模型看到什么 schema、怎么按用途发现）。
- `contract/`：跨域契约、输出 schema 与候选投影，被 catalog、接入层与 8 个业务域共同引用。
- `bridge/`、`upstream/`：接入层——stdio 子进程与 Pi 桥接、Bangumi 上游 HTTP。
- `service.ts`：业务分派（校验参数 → 查 `tools/index.ts` 的 `EXECUTORS` / `WRITE_EXECUTORS` → 查上游 → 校验输出 → 缓存）。
- `tools/`：8 个实现域，每个工具一个文件，导出 `definition` 与 `execute`；只被单域使用的支撑模块在 `<域>/lib/`。

一次工具调用的完整路径：

```
模型 → Pi 工具 → bridge/pi-tools.ts（输入校验、输出校验、错误分类）
  → bridge/client.ts（stdio 调子进程）
  → bridge/server.ts（写工具检查 _meta 里的宿主 guard）
  → service.ts（dispatch → 执行器 → 上游 → 输出契约 → 缓存）
  → upstream/transport.ts（真实 HTTP）
```

## 索引

| 文档 | 它是什么 | 场景 |
|---|---|---|
| [catalog](catalog/index.md) | 目录装配、工具发现、输出/模型 schema 派生 | 加工具声明、改模型可见 schema |
| [service](service/index.md) | `dispatch`、缓存、输出校验与后处理 | 改一次调用的分派与结果处理 |
| [tools](tools/index.md) | 8 个实现域总表 | 定位具体工具文件 |
| [tools/write](tools/write/index.md) | 写入链路与安全边界 | 一切写入相关改动 |
| [tools/read](tools/read/index.md) | 账户、收藏、浏览、只读恢复 | 改读取 |
| [tools/candidate](tools/candidate/index.md) | 候选漏斗与稳定投影 | 改候选字段与筛选 |
| [tools/subject](tools/subject/index.md) | 作品、章节、人物、角色 | 改实体读取与输出 |
| [tools/relation](tools/relation/index.md) | 关系展开与血缘 | 改关系分页 |
| [tools/community](tools/community/index.md) | 社区只读内容 | 改社区读取 |
| [tools/resource](tools/resource/index.md) | 缓存资源、输出 schema、图片 | 改资源引用 |
| [bridge](bridge/index.md) | stdio 服务、client、Pi 桥接、字段投影 | 改子进程与桥接 |
| [upstream](upstream/index.md) | 上游 HTTP 与四条来源 | 改网络 |
| [contract](contract/index.md) | 跨域契约、输出 schema 与候选投影 | 改共享契约、查契约归属 |

## 规则

**1. `mcp/` 不引用 `web/`。**

- **规则**：`service.ts`、`bridge/server.ts`、`catalog/catalog.ts` 都不 import `web/`；跨向 web 的类型引用只在 `bangumi/src/output/content/`（`content-types.ts` 与 `content-view.ts` 各一行 `import type`）。
- **为什么**：MCP 子进程要能独立起；一旦引用 `web/`，子进程会把整个 Web 服务端拖进来，还会成环。
- **后果**：子进程启动变慢甚至失败，且 `check-structure.mjs` 会报红。

**2. 每个工具一个文件，声明与实现同处。**

- **规则**：`tools/<域>/<工具>.ts` 导出 `definition`（`readTool(...)` / `writeTool(...)`）与 `execute`；`tools/index.ts` 把 71 个声明收束成 `TOOLS`，并登记 `EXECUTORS` / `WRITE_EXECUTORS`。
- **为什么**：`tools/index.ts` 的注释是「只聚合声明，不 import 实现」；口径统一才能让 `catalog` 按 `effect` 自动派生。
- **后果**：把实现塞进聚合文件后，新增工具要改三处，且 `mcp.md` 的生成口径与真实声明分叉。

**3. 写工具的授权信封只走宿主 `_meta`。**

- **规则**：底层写工具要求请求带 `bangumi/guard`，缺失即 `AUTHORIZATION_REQUIRED`；模型参数里没有这个字段。
- **为什么**：这是「模型拿不到逐项写工具」的最后一道检查，细节见 [tools/write](tools/write/index.md)。
- **后果**：放宽这条，模型可以拆成多个单项写调用绕过「一次完整计划一次授权」。

## 边界

不覆盖：模型可见的工具装配（在 `agent/extension/tools/`）、写入确认在浏览器侧的表现（在 [web](../web/index.md)）。工具字段表是生成物 `bangumi/mcp.md`，由 `node scripts/sync-mcp-doc.mjs` 从 `dist` 渲染。
