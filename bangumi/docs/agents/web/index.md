# web：浏览器服务端

> 覆盖 `bangumi/src/utils/web/` ｜ 核对 2026-11-30

## 功能介绍

宿主侧的浏览器服务：**回环 HTTP + SSE**，把同一套会话状态下发给浏览器。11 个文件，分工是死的——`server.ts` 只留连接、鉴权与帧下发；命令表、请求体解析、响应头、静态托管各自成文件。

浏览器只做两件事：提交命令（`POST /api/...`）与展示宿主下发的文本（`GET /api/events`）。**会话归属、工具执行、模型请求都在宿主**。本应用只读公开资料：不读取 Bangumi 账户私有数据，`/api/credentials` 收的是**模型提供方的 API Key**，与 Bangumi 账户无关。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/web/protocol.ts` | **跨端类型唯一来源**：`TranscriptItemView`（九种 `kind`）、`MessageBlock`、`ServerEvent`、全部命令载荷与 `ToolCatalogView`；`ToolFamily` 从 `utils/contract` 再导出。纯类型与纯数据，被前端以 `export type *` 转发 | 改协议 |
| `bangumi/src/utils/web/message-blocks.ts` | 载荷 → 内容块：`blocksFromContent`（结构化共享的流式投影）/ `blocksFromMessage` / `reasoningTextFrom` / `toolCallsFrom` | 改块投影 |
| `bangumi/src/utils/web/session.ts` | **一个会话的视图状态机**：Pi 事件 → 条目；浏览器命令 → Pi 会话 API（提交、取消、换模型、思考强度、模型密钥） | 改条目、历史重建、命令行为 |
| `bangumi/src/utils/web/session-manager.ts` | 多会话登记与切换：`{ runtime, web }`，同一会话复用同一运行时；新会话复用首个运行时的 `modelRuntime` | 改开会话、切会话 |
| `bangumi/src/utils/web/api-routes.ts` | **POST 命令表**：`GLOBAL_API_ROUTES` 只有 `/api/session`，`SESSION_API_ROUTES` 6 个（`submit` / `cancel` / `model` / `thinking` / `credentials` / `credentials/clear`） | 加命令、改字段上限 |
| `bangumi/src/utils/web/http-input.ts` | `readJsonBody`（64 KiB 上限，超限 `req.destroy()`）、`objectValue` / `textValue` / `booleanValue` | 改请求体解析与字段校验 |
| `bangumi/src/utils/web/http-response.ts` | `sendJson` / `sendText` / `SECURITY_HEADERS` | 改安全头 |
| `bangumi/src/utils/web/static-assets.ts` | 静态托管：MIME 白名单、路径双重校验、SPA 兜底只对无扩展名路径 | 改前端产物托管 |
| `bangumi/src/utils/web/server.ts` | 连接、鉴权、帧下发与只读 GET：`startWebTerminal` / `takeFreshItems` / `takeLiveDelta` / `/api/tools` | 改 SSE、鉴权与工具目录接口 |
| `bangumi/src/utils/web/tool-view.ts` | 工具调用 → 视图：按注入的工具目录取中文标题与摘要字段，未知工具回落「工具调用」；`contentResultOf` 把声明了 `contentResult` 的展示工具结果投影成正文内容块 | 改过程区显示、改展示工具投影 |
| `bangumi/src/utils/web/error-view.ts` | 异常 → 脱敏文本 + 结构化诊断（`exceptionErrorView`） | 改错误呈现 |

## 帧与安全

**帧只有四种**（`ServerEvent`）：`state`（自愈通道，全量标量 + 要更新的 `items`）、`stream`（只带正文/思考增量）、`sessions`、`fatal`。

- `takeFreshItems(items, bookkeeping)`：整体替换（首帧、换会话、条目变少）、新条目（编号更大）、**条目原地更新**（编号不变但 `version` 变了）。
- `takeLiveDelta(previous, liveContent, liveThinking)`：**任何不确定都返回 `null`，调用方改发全量 `state` 帧**。它能算增量的前提是 `message-blocks.ts` 对未变的块做了结构共享。
- `FLUSH_MS = 16`（约 60Hz）；心跳 15s，同时承担探活——**断开的客户端必须立刻摘掉**。

**鉴权**：只监听 `127.0.0.1`；启动时生成 32 字节一次性令牌，`GET /?token=…` 换 `HttpOnly; SameSite=Strict` Cookie（或 `x-bgm-token` 头）；`Host` 必须是回环；端口被占用最多向后顺延 20 个（`PORT_ATTEMPTS`）。

**GET 接口**：`/api/state`、`/api/catalog`、`/api/tools`、`/api/events`，其余 GET 走静态资源与 SPA 兜底。

## 规则

**1. 命令归属按请求头固定，不在 `await` 后改。**

- **规则**：每个客户端带 `x-bgm-client` 与查看中的 `x-bgm-session`；handler 拿到的 session 已按请求头固定，**不能在 handler 里改用「当前查看的会话」**。
- **为什么**：请求发出后用户可能已经切走，按当前会话执行会把命令落到另一个会话上。
- **后果**：在两个会话间来回切时，提交或取消可能作用到非预期的会话。

**2. `img-src` 只放行 Bangumi 图床，不是整个 `https:`。**

- **规则**：`SECURITY_HEADERS` 的 `img-src` 是 `'self' data: https://lain.bgm.tv https://bgm.tv https://*.bgm.tv https://bangumi.tv https://*.bangumi.tv`，与 `payload.ts` 的 `readImage` 白名单一致。
- **为什么**：内容封面按协议是外域绝对地址；收成 `'self'` 会让全部封面被浏览器拦掉且宿主无报错；敞开 `https:` 等于给任意第三方一个无需脚本、无需点击的外发通道。
- **后果**：模型输出里的非 Bangumi 图片地址会在 `readImage` 被丢弃，组件显示占位块。

**3. 静态托管对**所有** `.html` 都是 `no-store`。**

- **规则**：`cache-control` 的豁免覆盖全部 `.html`，不只 `index.html`；带内容哈希的 assets 才走长缓存。
- **为什么**：某个 HTML 入口若落进 `max-age=3600`，改完前端刷新还是旧 HTML + 旧 assets。
- **后果**：实测踩过——文档页长时间显示旧示例数据，排查时以为是渲染 bug。

**4. 工具视图不保存第二张工具名表。**

- **规则**：`tool-view.ts` 的中文标题、工具族、摘要字段与 `contentResult` / `contentKind` 来自 `installToolCatalog(catalog)` 注入的目录（由 `runHost` 在装配前调用）；本文件只保留回退规格「工具调用」、`contentResultOf` 与结果投影。
- **为什么**：工具名、呈现规格的唯一来源是 `src/tools/`；Web 侧再抄一张表就是第二个来源（改造前 `EXACT` 表就是这样，漏改无红灯）。
- **后果**：注入缺失时功能仍可用，但过程区统一退化成「工具调用」——这是有意的可观察降级。

**5. 工具目录由注入的清单投影，页面不另维护清单。**

- **规则**：`/api/tools` 返回的 `ToolCatalogView` 由 `utils/launcher/tool-catalog.ts` 从注入的声明清单投影（`HostContext.catalog`）与 `capability.systemPrompt` 组装；查询工具与展示工具按 `presentation.group` 分成两组；工具名、说明、参数 JSON Schema、呈现规格都取自工具面。
- **为什么**：工具页要展示的是宿主真实的注册结果；在浏览器或第二张表里手写清单，会与 `src/tools/` 漂移。
- **后果**：工具增删或 schema 改动后，页面仍显示旧内容，而且没有任何红灯。

## 边界

不覆盖：前端渲染与样式（`web/src/**`，前端知识库在 `web/docs/agents/`）、工具实现（[tools](../tools/index.md)）、模型请求与运行时装配（[agent/runtime](../agent/runtime/index.md)）。
