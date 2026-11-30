# bangumi：只读数据域

> 覆盖 `bangumi/src/utils/bangumi/` ｜ 核对 2026-11-30

## 功能介绍

宿主唯一的 Bangumi 数据实现：**匿名公开只读**。5 个文件，职责是死的——`client.ts` 只发 HTTP，`proxy.ts` 只做代理发现，`records.ts` 只做与实体无关的归一原语，`entities.ts` 只把上游响应投影成载荷字段。这一层不感知 Pi、Web、会话与工具面；查询工具的实现在 `bangumi/src/tools/impl/read/`，展示工具由 `bangumi/src/tools/impl/content/` 从 content 契约生成。

产品口径是「**6 个只读查询工具 + 12 个无副作用展示工具**」：不访问账户私有数据，不修改任何数据，也没有 NSFW 与私有收藏。工具名与参数逐字对齐 `bangumi-mcp-lite` 的 compact 模式。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/bangumi/index.ts` | 域入口：`BangumiClient`、`BangumiError` / `toErrorPayload`、归一原语、实体投影、`BGM_V0_ORIGIN` / `BGM_P1_ORIGIN` | 工具面引用 |
| `bangumi/src/utils/bangumi/client.ts` | `BangumiClient`：v0 / p1 两个上游、超时（默认 25s，可被 `BANGUMI_REQUEST_TIMEOUT_MS` 覆盖）、并发 4、重试 2 次、HTTP 状态到错误码的映射 | 改上游地址、超时、重试、错误映射 |
| `bangumi/src/utils/bangumi/proxy.ts` | `AutoProxyManager`：环境变量 → Windows 系统代理（TTL 15s）→ 直连；按代理地址缓存 `ProxyAgent`，`close()` 关连接池 | 改代理发现顺序、排查「直连还是走代理」 |
| `bangumi/src/utils/bangumi/errors.ts` | `BangumiError` + 8 个错误码（`INVALID_INPUT`、`BGM_NOT_FOUND`、`BGM_AUTH_OR_NSFW_RESTRICTED`、`BGM_RATE_LIMITED`、`BGM_UPSTREAM_ERROR`、`BGM_NETWORK_ERROR`、`BGM_TIMEOUT`、`INVALID_RESPONSE`）与 `toErrorPayload` | 加错误码、改错误信封 |
| `bangumi/src/utils/bangumi/records.ts` | 归一原语：`asRecord` / `asArray` / `asString` / `asNumber`、`truncateText`、`cleanBbcode`、`normalizeInfobox`、`unixSecondsToIso`、`buildPageMeta`、五张类型标签表 | 改截断、清洗、分页元信息、标签文案 |
| `bangumi/src/utils/bangumi/entities.ts` | 实体投影：`formatSubjectSummary` / `formatSubjectDetails` / `formatEpisode` / `formatPerson*` / `formatCharacter*` / `formatSubjectComment`，被多个工具共用 | 改返回给模型的作品、人物、角色、章节、评论字段 |

**6 个查询工具与对应上游**（工具名是模型契约，不能改名；实现在 `bangumi/src/tools/impl/read/`）：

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
- **为什么**：域入口写明「不感知 Pi、Web、会话与工具面」，工具面只通过这里取能力；多一条修改入口，就会绕过 6 工具的全量可见面。
- **后果**：一旦有修改入口，模型可见能力与产品口径（匿名公开只读）分叉，且没有确认链路兜底。

**2. 数据域是叶子，不得反向依赖。**

- **规则**：本域只能依赖 `utils/{error,text,contract}` 与自身；不得 import `utils/agent`、`utils/web`、`utils/launcher` 或 `src/tools`。
- **为什么**：它被工具面与 Web 同时消费，反向即成环。
- **后果**：环上模块初始化顺序不确定，症状随机，`tsc` 未必报错。

**3. 分页用 `page.nextOffset`，不把 estimated 当精确值。**

- **规则**：`records.ts` 的 `buildPageMeta` 给出 `nextOffset` 与 `hasMore`；搜索的 `total` 是估计值，`totalKind` 标明来源。
- **为什么**：上游搜索不保证总数精确，续页只认偏移量。
- **后果**：把估计值当全站数量，回答里会出现自相矛盾的数字。

**4. 跨工具共用的投影放这里，单工具专有的投影放工具文件。**

- **规则**：`entities.ts` 只放被两个及以上工具使用的投影；只有一个工具用的字段裁剪写在 `tools/impl/read/<工具>/execute.ts`。
- **为什么**：`formatSubjectSummary` 同时被 search、browse、relations、collections 使用；反过来把单工具投影上提，会让数据域跟着单个工具的迭代节奏走。
- **后果**：投影下沉过深时，改一个工具的输出字段要进数据域，工具作者被迫读底层。

## 边界

不覆盖：工具契约、分派与呈现（在 [tools](../tools/index.md)）、工具注册与 Pi 接入（在 [agent/extension](../agent/extension/index.md)）、前端渲染（`web/src/**`）。
