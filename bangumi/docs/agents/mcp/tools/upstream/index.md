# mcp/tools/upstream：Bangumi 上游 HTTP

> 覆盖 `bangumi/src/mcp/tools/upstream/` ｜ 核对 2026-11-29

## 功能介绍

`transport.ts`（465 行）是全部上游请求的唯一出口，落在三个主机上：

| 主机 | 用途 | 特点 |
|---|---|---|
| `https://api.bgm.tv` | v0 公共接口 | JSON，不需要登录；`nsfw` 由 `nsfw` 参数与账户范围决定 |
| `https://next.bgm.tv` | p1 账户与社区接口（`/p1/...`） | 需要会话 Cookie；社区内容也走这里 |
| `https://bgm.tv` | 网页 HTML（收藏列表兜底） | 解析 HTML，`redirect: 'manual'` 便于识别登录跳转 |

逻辑上仍是四条来源：**v0 / p1 / web / community**；community 复用 p1 主机，靠路径区分。

## 索引

按导出与 grep 定位：

| 想找什么 | grep 什么 |
|---|---|
| 传输接口与入参 | `McpTransport`、`McpRequestOptions`、`McpTransportOptions`、`createMcpTransport` |
| 读作用域 | `McpReadScope` |
| 账户与 NSFW | `nsfwApplied`、`source: 'p1'`、`expectedAccountId` |
| 网页兜底 | `https://bgm.tv`、`redirect: 'manual'` |
| 复用的登录传输 | `AccountTransport`、`awaitResponse`、`readResponseText` |
| 代理 | `ProxyDispatchers` |

## 规则

**1. 主机只能是白名单里的三个。**

- **规则**：公共请求用 `new URL(path, 'https://api.bgm.tv')` 后校验 `url.origin`；不是白名单主机就抛 `INVALID_INPUT`。
- **为什么**：`path` 可能来自模型参数；不校验 origin 就能被拼出任意地址，把用户凭据带到第三方。
- **后果**：模型（或注入内容）构造一个绝对 URL，会话 Cookie 就随请求发出去。

**2. 复用 `login/transport.ts` 的超时与取消边界。**

- **规则**：`AccountTransport`、`awaitResponse`、`discardResponse`、`readResponseText`、`withoutNetworkAttempt` 都从 `bangumi/src/login/transport.ts` 取。
- **为什么**：登录与业务请求面对同一个上游，超时、取消、错误诊断必须一套口径；各写一份会让「到底有没有发出请求」无法判断。
- **后果**：写入的 `networkAttempted` 判定失真，恢复逻辑会做出错误结论。

**3. 请求带固定 User-Agent。**

- **规则**：所有请求带 `MyBangumiAssistant/0.1.0 (...)` 的 UA。
- **为什么**：上游按 UA 识别客户端；随机或伪造 UA 会让限流与封禁策略落到所有用户身上。
- **后果**：被上游按可疑流量处理。

## 边界

不覆盖：输出契约与缓存（[service](../../service/index.md)、[resource](../resource/index.md)）、代理发现与切换（`bangumi/src/support/proxy-controller.ts`）、登录流程（[login](../../../login/index.md)）。
