# bangumi：只读数据域

> 覆盖 `bangumi/src/bangumi/` ｜ 核对 2026-11-29

## 功能介绍

宿主唯一的 Bangumi 数据实现：**匿名公开只读**。7 个文件，职责是死的——`client.ts` 只发 HTTP，`proxy.ts` 只做代理发现，`handlers.ts` 只把上游响应投影成工具载荷，`tools.ts` 只声明 6 个聚合工具的输入契约与分派。这一层不感知 Pi、Web 与会话；宿主与外部只通过 `bangumi/src/bangumi/index.ts` 取 `BANGUMI_TOOLS` 与 `BANGUMI_INSTRUCTIONS`。

产品口径是「**只读 6 工具**」：不访问账户私有数据，不修改任何数据，也没有 NSFW 与私有收藏。工具名与参数逐字对齐 `bangumi-mcp-lite` 的 compact 模式。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/bangumi/index.ts` | 域入口：`BangumiClient`、`BangumiError` / `toErrorPayload`、`BANGUMI_TOOLS` / `BANGUMI_INSTRUCTIONS`、`BGM_V0_ORIGIN` / `BGM_P1_ORIGIN` | 域外引用 |
| `bangumi/src/bangumi/client.ts` | `BangumiClient`：v0 / p1 两个上游、超时（默认 25s，可被 `BANGUMI_REQUEST_TIMEOUT_MS` 覆盖）、并发 4、重试 2 次、HTTP 状态到错误码的映射 | 改上游地址、超时、重试、错误映射 |
| `bangumi/src/bangumi/proxy.ts` | `AutoProxyManager`：环境变量 → Windows 系统代理（TTL 15s）→ 直连；按代理地址缓存 `ProxyAgent`，`close()` 关连接池 | 改代理发现顺序、排查「直连还是走代理」 |
| `bangumi/src/bangumi/errors.ts` | `BangumiError` + 8 个错误码（`INVALID_INPUT`、`BGM_NOT_FOUND`、`BGM_AUTH_OR_NSFW_RESTRICTED`、`BGM_RATE_LIMITED`、`BGM_UPSTREAM_ERROR`、`BGM_NETWORK_ERROR`、`BGM_TIMEOUT`、`INVALID_RESPONSE`）与 `toErrorPayload` | 加错误码、改错误信封 |
| `bangumi/src/bangumi/formatters.ts` | 字段投影：`truncateText`、`cleanBbcode`、`normalizeInfobox`、`buildPageMeta` 与 `formatSubjectSummary` / `formatSubjectDetails` / `formatEpisode` / `formatPerson*` / `formatCharacter*` / `formatSubjectComment` | 改返回给模型的作品、人物、角色、章节、评论字段 |
| `bangumi/src/bangumi/handlers.ts` | 17 个 handler：上游路径、查询参数、分页与字段裁剪都在这里 | 改某类实体的读取口径 |
| `bangumi/src/bangumi/tools.ts` | 6 个工具的 zod 输入契约、参数校验与分派；`BANGUMI_INSTRUCTIONS` 是面向模型的路由说明 | 加工具、改参数、改提示词里的工具路由 |

**6 个工具与对应上游**（工具名是模型契约，不能改名）：

| 工具 | 覆盖的上游 | 说明 |
|---|---|---|
| `search(target=subject\|person\|character)` | `/v0/search/subjects`、`/v0/search/persons`、`/v0/search/characters` | 关键词搜索；按目标类型校验互斥参数 |
| `browse(mode=calendar\|catalog)` | `/calendar`、`/v0/subjects` | 当季每日放送表，或按类型 / 分类 / 年月 / 平台 / 排行浏览 |
| `get_details(entity=subject\|person\|character\|episode)` | `/v0/subjects/{id}`、`/v0/persons/{id}`、`/v0/characters/{id}`、`/v0/episodes/{id}` | 按明确 ID 读详情；`include` 控制详细字段组 |
| `get_relations(source_type=subject\|person)` | `/v0/subjects/{id}/{subjects,characters,persons}`、`/v0/persons/{id}/{subjects,characters}`、`/v0/episodes` | 关联作品、角色与声优、制作人员、章节列表 |
| `get_subject_comments` | `/p1/subjects/{id}/comments` | 公开吐槽/短评，已清洗 BBCode |
| `get_user_collections` | `/v0/users/{username}/collections` | 指定用户名的公开收藏 |

## 规则

**1. 只读是产品边界，不是临时省略。**

- **规则**：`client.ts` 只暴露 `v0` / `p1` 的 `GET`（`RequestOptions.method` 的 `POST` 分支没有调用者，不得用来加修改类接口）；没有账户、凭据、收藏修改、目录创建任何入口。
- **为什么**：`bangumi/src/bangumi/index.ts` 的边界写明「不感知 Pi、Web 与会话」，宿主只通过工具声明取能力；多一条修改入口，就会绕过 6 工具的全量可见面。
- **后果**：一旦有修改入口，模型可见能力与产品口径（匿名公开只读）分叉，且没有确认链路兜底。

**2. 工具名与参数是模型契约，改它等于改协议。**

- **规则**：6 个名字（`search`、`browse`、`get_details`、`get_relations`、`get_subject_comments`、`get_user_collections`）与参数名逐字固定；新增能力优先扩展现有工具的 `mode` / `entity` / `kind`，不新起同义工具。
- **为什么**：`web/tool-view.ts` 的 `EXACT` 表与 `BANGUMI_INSTRUCTIONS` 都按这 6 个名字写。
- **后果**：改名会让工具视图回落成「工具调用」，模型也会按旧路由调用。

**3. 传 ID 前必须先查。**

- **规则**：工具描述与 `BANGUMI_INSTRUCTIONS` 都要求先通过 `search` / `browse` / `get_relations` 确认 ID；不确定就继续查，不编造。
- **为什么**：Bangumi 的 ID 空间按实体分开，猜出来的 ID 会返回 404 或错实体。
- **后果**：模型把 404 说成「作品不存在」，用户得到错误结论。

**4. 分页用 `page.nextOffset`，不把 estimated 当精确值。**

- **规则**：`formatters.ts` 的 `buildPageMeta` 给出 `nextOffset` 与 `hasMore`；搜索的 `total` 是估计值。
- **为什么**：上游搜索不保证总数精确，续页只认偏移量。
- **后果**：把估计值当全站数量，回答里会出现自相矛盾的数字。

## 边界

不覆盖：工具注册与 Pi 接入（在 [agent/extension](../agent/extension/index.md)）、HTTP 超时之外的重试策略（重试在本域，模型请求重试归 Pi，见 [agent/runtime](../agent/runtime/index.md)）、前端渲染（`web/src/**`）。
