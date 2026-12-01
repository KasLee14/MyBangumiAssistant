# web：浏览器服务端

> 覆盖 `bangumi/src/utils/web/` ｜ 核对 2026-11-30

## 功能介绍

宿主侧的浏览器服务：**回环 HTTP + SSE**，把同一套会话状态下发给浏览器。9 个文件，分工是死的——`server.ts` 只留连接、鉴权与帧下发；命令表、请求体解析、响应头、静态托管各自成文件。

浏览器只做两件事：提交命令（`POST /api/...`）与展示宿主下发的文本（`GET /api/events`）。**会话归属、工具执行、模型请求都在宿主**。本应用只读公开资料：不读取 Bangumi 账户私有数据，`/api/credentials` 收的是**模型提供方的 API Key**，与 Bangumi 账户无关。

**帧只有四种**（`ServerEvent`，定义在 `packages/contract/src/protocol.ts`）：`state`（自愈通道，全量标量 + 要更新的 `items`）、`stream`（只带正文/思考增量）、`sessions`、`fatal`。鉴权只管回环：只监听 `127.0.0.1`，启动时生成 32 字节一次性令牌，`GET /?token=…` 换 `HttpOnly; SameSite=Strict` Cookie（或 `x-bgm-token` 头），`Host` 必须是回环；端口被占用最多向后顺延 20 个（`PORT_ATTEMPTS`）。

## 读法

1. 加或改一条浏览器命令 → `api-routes.ts` 的路由表与 handler；字段校验用 `http-input.ts` 的原语。
2. 改帧的内容或节奏 → `server.ts` 的 `takeFreshItems` / `takeLiveDelta` 与 `FLUSH_MS`。
3. 改「一个会话里发生什么」→ `session.ts`（Pi 事件 → 条目；命令 → Pi 会话 API）。
4. 改「多个会话怎么登记与切换」→ `session-manager.ts`。
5. 改过程区工具卡片的标题与结果 → `tool-view.ts`；呈现规格不在这里，由 `installToolCatalog` 注入。
6. 改静态资源托管与安全头 → `static-assets.ts` / `http-response.ts`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `packages/contract/src/protocol.ts` | **跨端类型唯一来源**：`TranscriptItemView`（九种 `kind`）、`MessageBlock`、`ServerEvent`、全部命令载荷与 `ToolCatalogView` | 改协议 |
| `packages/contract/src/message-blocks.ts` | 载荷 → 内容块：`blocksFromContent` / `blocksFromMessage` / `reasoningTextFrom` / `toolCallsFrom` | 改块投影 |
| `bangumi/src/utils/web/server.ts` | 连接、鉴权、帧下发与只读 GET（`/api/state`、`/api/catalog`、`/api/tools`、`/api/prompts`、`/api/events`）；`startWebTerminal` / `takeFreshItems` / `takeLiveDelta` | 改 SSE、鉴权与工具/提示词目录接口 |
| `bangumi/src/utils/web/session.ts` | **一个会话的视图状态机**：Pi 事件 → 条目；浏览器命令 → Pi 会话 API（提交、取消、换模型、思考强度、模型密钥）。`ToolResultView.data` 承载工具结构化载荷，宿主不解释；`text` 仍是降级通道。`blank`（两侧都没有内容）是草稿会话的唯一口径，`summary()` 把它随会话列表下发 | 改条目、历史重建、命令行为 |
| `bangumi/src/utils/web/session-manager.ts` | 多会话登记与切换：`{ runtime, web }`，同一会话复用同一运行时；新会话复用首个运行时的 `modelRuntime`；`new` 请求先复用已有草稿会话，没有才建 | 改开会话、切会话 |
| `bangumi/src/utils/web/api-routes.ts` | **POST 命令表**：`GLOBAL_API_ROUTES` 只有 `/api/session`，`SESSION_API_ROUTES` 6 个（`submit` / `cancel` / `model` / `thinking` / `credentials` / `credentials/clear`） | 加命令、改字段上限 |
| `bangumi/src/utils/web/http-input.ts` | `readJsonBody`（64 KiB 上限，超限 `req.destroy()`）、`objectValue` / `textValue` / `booleanValue` | 改请求体解析与字段校验 |
| `bangumi/src/utils/web/http-response.ts` | `sendJson` / `sendText` / `SECURITY_HEADERS` | 改安全头 |
| `bangumi/src/utils/web/static-assets.ts` | 静态托管：MIME 白名单、路径双重校验、SPA 兜底只对无扩展名路径 | 改前端产物托管 |
| `bangumi/src/utils/web/tool-view.ts` | 工具调用 → 视图：`installToolCatalog` 注入的目录提供中文标题与摘要字段，未知工具回落「工具调用」；`contentResultOf` 把展示工具结果投影成正文内容块；`toolOutcome` 把信封内层载荷透传成 `ToolResultView.data` | 改过程区显示、改展示工具投影 |
| `bangumi/src/utils/web/error-view.ts` | `exceptionErrorView`：异常 → 脱敏文本 + 结构化诊断 | 改错误呈现 |

## 规范

**1. 命令归属按请求头固定，不在 `await` 后改。**

- **规则**：每个客户端带 `x-bgm-client` 与查看中的 `x-bgm-session`；handler 拿到的 session 已按请求头固定，不能在 handler 里改用「当前查看的会话」。
- **为什么**：请求发出后用户可能已经切走，按当前会话执行会把命令落到另一个会话上。

**2. `img-src` 只放行 Bangumi 图床，不是整个 `https:`。**

- **规则**：`SECURITY_HEADERS` 的 `img-src` 与前端 `payload.ts` 的 `readImage` 白名单一致（`lain.bgm.tv`、`bgm.tv`、`bangumi.tv` 及子域）。
- **为什么**：封面按协议必须是外域绝对地址；收成 `'self'` 会让全部封面被浏览器拦掉且宿主无报错，敞开 `https:` 等于给任意第三方一个无需脚本的外发通道。

**3. 静态托管对所有 `.html` 都是 `no-store`。**

- **规则**：`cache-control` 的豁免覆盖全部 `.html`，不只 `index.html`；带内容哈希的 assets 才走长缓存。
- **为什么**：某个 HTML 入口落进长缓存后，改完前端刷新还是旧 HTML + 旧 assets，会被误判成渲染 bug。

**4. 工具视图不保存第二张工具名表。**

- **规则**：中文标题、工具族、摘要字段与 `contentResult` / `contentKind` 来自 `installToolCatalog(catalog)` 注入的目录；`tool-view.ts` 只保留回退规格「工具调用」、`contentResultOf` 与结果裁剪。
- **为什么**：工具名与呈现规格的唯一来源是 `src/tools/`，再抄一张表就是第二个来源；注入缺失时统一退化成「工具调用」是有意的可观察降级。

**5. 帧不确定就发全量 `state`。**

- **规则**：`takeLiveDelta` 在无法证明「只是增量」时返回 `null`，调用方改发全量；`takeFreshItems` 处理整体替换、新条目与 `version` 变化导致的条目原地更新。
- **为什么**：能算增量的前提是 `message-blocks` 对未变的块做了结构共享；猜错会丢内容，而全量帧的代价只是带宽。

**6. 离线客户端必须立刻摘掉。**

- **规则**：心跳 15s 同时承担探活；`writableEnded` / `destroyed` 或写入失败的客户端立即 `dropClient`。
- **为什么**：只发不摘会让客户端清单一直留着已关闭的标签页，后续广播与计数全部失真。

## 边界

不覆盖：前端渲染与样式（`web/src/**`，前端知识库在 `web/docs/agents/`）；工具实现（[tools](../../tools/index.md)）；模型请求与运行时装配（[agent](../agent/index.md)）；启动参数与 Web 入口分派（[launcher](../launcher/index.md)）。
