# web：浏览器服务端

> 覆盖 `bangumi/src/web/` ｜ 核对 2026-11-29

## 功能介绍

宿主侧的浏览器服务：**回环 HTTP + SSE**，把同一套会话状态下发给浏览器。12 个文件，分工是死的——`server.ts` 只留连接、鉴权与帧下发；命令表、请求体解析、响应头、静态托管各自成文件。

浏览器只做两件事：提交命令（`POST /api/...`）与展示宿主下发的文本（`GET /api/events`）。**授权判定、工具执行、会话与模型都在宿主**。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/web/protocol.ts` | **跨端类型唯一来源**：`TranscriptItemView`（九种 `kind`）、`MessageBlock`（12 种组件块）、`ServerEvent`、全部命令载荷。纯类型与纯数据，`web/tsconfig.json` 直接 include 它 | 改协议 |
| `bangumi/src/web/message-blocks.ts` | 载荷 → 内容块：`blocksFromContent`（结构化共享的流式投影）/ `blocksFromMessage` / `reasoningTextFrom` | 改块投影 |
| `bangumi/src/web/session.ts` | **一个会话的视图状态机**（1577 行）：`WebInteractionChannel` + `WebSession`（Pi 事件 → 条目；浏览器命令 → Pi 会话 API） | 改条目、历史重建、确认与登录交互 |
| `bangumi/src/web/session-manager.ts` | 多会话登记与切换：`{ runtime, channel, web }`，同一会话复用同一运行时 | 改开会话、切会话 |
| `bangumi/src/web/api-routes.ts` | **13 个 POST 命令的表**：`GLOBAL_API_ROUTES` 只有 `/api/session`，`SESSION_API_ROUTES` 12 个 | 加命令、改字段上限 |
| `bangumi/src/web/http-input.ts` | `readJsonBody`（64 KiB 上限，超限 `req.destroy()`）与字段校验 | 改请求体解析 |
| `bangumi/src/web/http-response.ts` | `sendJson` / `sendText` / `SECURITY_HEADERS` | 改安全头 |
| `bangumi/src/web/static-assets.ts` | 静态托管：MIME 白名单、路径双重校验、SPA 兜底只对无扩展名路径 | 改前端产物托管 |
| `bangumi/src/web/server.ts` | 连接、鉴权、帧下发：`startWebTerminal` / `flushClient` / `takeFreshItems` / `takeLiveDelta` | 改 SSE 与鉴权 |
| `bangumi/src/web/tool-view.ts` | 工具调用 → 视图：`EXACT` 表 + `RULES` 表，中文标题、参数摘要、结果投影 | 改过程区显示 |
| `bangumi/src/web/write-activity.ts` | 批量写入回执 → 文本 + 状态（`projectWriteActivity`） | 改写入进度显示 |
| `bangumi/src/web/error-view.ts` | 错误 → 脱敏文本 + 结构化诊断（`assistantErrorView` / `exceptionErrorView`） | 改错误呈现 |

## 帧与安全

**帧只有四种**（`ServerEvent`）：`state`（自愈通道，全量标量 + 要更新的 `items`）、`stream`（只带正文/思考增量）、`sessions`、`fatal`。

- `takeFreshItems(items, bookkeeping)`：整体替换（首帧、换会话、条目变少）、新条目（编号更大）、**条目原地更新**（编号不变但 `version` 变了）。
- `takeLiveDelta(previous, liveContent, liveThinking)`：**任何不确定都返回 `null`，调用方改发全量 `state` 帧**。它能算增量的前提是 `message-blocks.ts` 对未变的块做了结构共享。
- `FLUSH_MS = 16`（约 60Hz）；心跳 15s，同时承担探活——**断开的客户端必须立刻摘掉**，否则「还有浏览器在等确认」会一直成立。

**鉴权**：只监听 `127.0.0.1`；启动时生成 32 字节一次性令牌，`GET /?token=…` 换 `HttpOnly; SameSite=Strict` Cookie（或 `x-bgm-token` 头）；`Host` 必须是回环；端口被占用最多向后顺延 20 个（`PORT_ATTEMPTS`）。

## 规则

**1. 命令归属按请求头固定，不在 `await` 后改。**

- **规则**：每个客户端带 `x-bgm-client` 与查看中的 `x-bgm-session`；handler 拿到的 session 已按请求头固定，**不能在 handler 里改用「当前查看的会话」**。
- **为什么**：请求发出后用户可能已经切走，按当前会话执行会把写入落到另一个会话上。
- **后果**：在两个会话间来回切时，写命令可能提交到非预期的会话。

**2. `img-src` 只放行 Bangumi 图床，不是整个 `https:`。**

- **规则**：`SECURITY_HEADERS` 的 `img-src` 是 `'self' data: https://lain.bgm.tv`。
- **为什么**：组件封面按协议必须是外域绝对地址；收成 `'self'` 会让全部封面被浏览器拦掉且宿主无报错；敞开 `https:` 等于给任意第三方一个无需脚本、无需点击的外发通道。
- **后果**：敞开时，模型输出的 `image` 字段就能把用户出口 IP 与 UA 送出去。

**3. 静态托管对**所有** `.html` 都是 `no-store`。**

- **规则**：`cache-control` 的豁免覆盖全部 `.html`，不只 `index.html`；带内容哈希的 assets 才走长缓存。
- **为什么**：另一个 HTML 入口若落进 `max-age=3600`，改完前端刷新还是旧 HTML + 旧 assets。
- **后果**：实测踩过——文档页长时间显示旧示例数据，排查时以为是渲染 bug。

## 边界

不覆盖：前端渲染与样式（`web/src/**`，前端知识库在 `web/docs/agents/`）、工具实现（`mcp/`）、正文装配（[output/presentation](../output/presentation/index.md)）。
