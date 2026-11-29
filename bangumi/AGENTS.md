# bangumi：宿主侧

`bangumi/` 是 Bangumi AI 助手的**宿主侧**：Node + TypeScript（`"type": "module"`，`engines.node` 为 `>=24.14.0 <25`）。它一个人戴三顶帽子：**本地 MCP 工具层**（71 个底层工具）、**Pi 会话宿主**（模型、工具循环、会话落盘归 Pi，宿主只做注册与投影）、**Web 终端服务端**（回环 HTTP + SSE）。

**动手前先读知识库入口**：[bangumi/docs/agents/index.md](docs/agents/index.md)。它把「要改什么」分到该读的那一篇文档；本文档只写每次写代码都必须读的内容。

## 不要做的事

**1. 依赖方向不得反向。**

- **规则**：`agent/extension/` 可以依赖 `mcp/`、`login/`、`tracing/`、`support/`、`strategies/`、`interaction/`；`agent/runtime/` 依赖 `output/`、`pi/`、`support/`；`web/` 依赖 `mcp/`（只取类型）、`login/`、`support/`、`agent/session/`；`mcp/` 不引用 `web/`。全仓只有两处「非 web → web」，都在 `bangumi/src/output/content/`：`content-types.ts` 第 1 行的 `import type { ContentBlockView }` 与 `content-view.ts` 第 2 行的 `import type { MessageBlock }`——12 种组件名与载荷只有一份定义，两处都是 `import type`（编译期擦除）。边界断言在 `bangumi/scripts/check-structure.mjs`。
- **为什么**：`interaction/` 被四个方向引用，反向即成环；`web/` 与 `mcp/` 之间成环会让 MCP 子进程被整个 Web 服务端拖住。
- **后果**：环上模块的初始化顺序不确定，症状随机，`tsc` 未必报错。

**2. 不动产物与 vendored 依赖。**

- **规则**：`dist/` 与 `node_modules/` 是产物；[mcp.md](mcp.md) 是生成物（`node scripts/sync-mcp-doc.mjs` 从 `dist` 渲染，带 `--check` 模式），**不要手改**；`pi/` 是 vendored 上游，只读。
- **为什么**：手改 `mcp.md` 会在下次生成时被覆盖，且与真实 schema 分叉；`pi/` 的改动会被上游升级冲掉。
- **后果**：模型看到的手改字段表与真实工具契约不一致，调用必然失败且错误信息误导。

## 必须做的事

**1. 改完 `bangumi/src` 必须重建产物并重启。**

- **规则**：改任何 `bangumi/src/**` 后跑 `npm run typecheck && npm run build`（宿主 `tsc` + 复制策略 Skills），然后重跑仓库根的 `node dev.mjs`。`npm run web` 与 `npm run tui` 读的是 `dist/src/main.js`，自己**不构建**；本地 MCP 子进程读的是 `dist/src/mcp/tools/bridge/server.js`。
- **为什么**：宿主没有热更，前端有 HMR；改完不构建，跑的还是旧代码，而且**不报错**。
- **后果**：整条链路只有一半更新，症状看起来像前端 bug（实测踩过：界面没有过程控制行，因为宿主还是旧投影）。

**2. 写入只能走 `execute_write_batch`。**

- **规则**：所有写入提交**完整计划**，单项也提交一条 `operation`；模型拿不到逐项写工具；没有已连接的交互通道就**拒绝**写入而不是挂起；一轮只能提交一个计划；确认期间冻结授权范围；`value.verification` 才是结论，提交回执不是；未知结果不重发；额度按网络阶段计。逐条依据见 [写入链路](docs/agents/mcp/tools/write/index.md)。
- **为什么**：这些条件写在 `write-boundary.ts` 的 `assertReady` / `authorize` / `executeApproved` 里，绕开一处就等于让模型自己决定改哪个账户。
- **后果**：写错会真的改到用户 Bangumi 账号上的数据，且部分失败无法靠模型自述补救。

**3. 改完代码就把知识库一起改，不再单独征询确认。**

- **规则**：新增/删除/重命名 `bangumi/src/**` 下的文件、改工具清单或 schema、改 `package.json` 的 `scripts`、改分层边界与写入约束，都在**同一次改动里**更新 `bangumi/docs/agents/**` 对应篇目。只有「文档写 A、源码是 B」这种事实分歧，才停下来问人。
- **为什么**：宿主没有 `check:docs` 门禁；同步本身就是开发的一部分，等确认只会把偏差留到下一次对话。
- **后果**：漏一次，下一个人就得拿源码反推文档，知识库从此不可信。

> 本文档与 `bangumi/docs/agents/` 下的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见 [入口的「铁律」](docs/agents/index.md)。
