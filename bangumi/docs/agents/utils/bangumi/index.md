# bangumi：只读数据域

> 覆盖 `bangumi/src/utils/bangumi/` ｜ 核对 2026-11-30

## 功能介绍

宿主唯一的 Bangumi 数据实现：**匿名公开只读**。6 个文件，职责是死的——`client.ts` 只发 HTTP，`proxy.ts` 只做代理发现，`errors.ts` 只定义错误码与错误信封，`records.ts` 只做与实体无关的归一原语，`entities.ts` 只把上游响应投影成载荷字段，`index.ts` 是唯一导出面。

这一层不感知 Pi、Web、会话与工具面；查询工具的实现在 `bangumi/src/tools/impl/read/`，展示工具整体退场后，查询结果由前端按 `toolName + data.kind` 渲染成视图。产品口径是「**7 个只读查询工具 + 0 个展示工具**」：不访问账户私有数据，不修改任何数据，也没有 NSFW 与私有收藏。

## 读法

1. 改上游地址、超时、并发、重试、HTTP 状态到错误码的映射 → `client.ts`。
2. 排查「这次请求走没走代理」→ `proxy.ts`；改发现顺序先读 `AutoProxyManager`。
3. 加错误码或改对外错误信封 → `errors.ts`。
4. 改截断、BBCode 清洗、分页元信息 → `records.ts`；改类型标签 → `packages/contract/src/labels.ts`。
5. 改返回给模型的作品、人物、角色、章节、评论字段 → `entities.ts`；先确认这个投影是不是被两个及以上工具共用。
6. 工具只需要从 `index.ts` 取，不直接引用内部文件。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/bangumi/index.ts` | 域入口：`BangumiClient`、`BangumiError` / `toErrorPayload`、归一原语、实体投影、`BGM_V0_ORIGIN` / `BGM_P1_ORIGIN` | 工具面引用 |
| `bangumi/src/utils/bangumi/client.ts` | `BangumiClient`：`v0()` / `p1()` 两个上游、客户端自身默认超时 25s（宿主由 `--timeout` 控制，默认 60000ms；`BANGUMI_REQUEST_TIMEOUT_MS` 仅在直接构造客户端时生效）、并发 4、重试 2 次、HTTP 状态到错误码的映射 | 改上游地址、超时、重试、错误映射 |
| `bangumi/src/utils/bangumi/proxy.ts` | `AutoProxyManager`：环境变量 → Windows 系统代理（TTL 15s）→ 直连；按代理地址缓存 `ProxyAgent`，`close()` 关连接池 | 改代理发现顺序、排查「直连还是走代理」 |
| `bangumi/src/utils/bangumi/errors.ts` | `BangumiError` + 8 个错误码与 `toErrorPayload` | 加错误码、改错误信封 |
| `bangumi/src/utils/bangumi/records.ts` | 归一原语：`asRecord` / `asArray` / `asString` / `asNumber`、`truncateText`、`cleanBbcode`、`normalizeInfobox`、`unixSecondsToIso`、`buildPageMeta`、五张类型标签表（从 `@bgm/contract` 的 `labels.ts` 转发） | 改截断、清洗、分页元信息、转发标签表 |
| `bangumi/src/utils/bangumi/entities.ts` | 实体投影：`formatSubjectSummary` / `formatSubjectDetails` / `formatEpisode` / `formatPerson*` / `formatCharacter*` / `formatSubjectComment`；图床取址 `imageUrlOf` 同时认 `images` 对象与 `image` 字符串（人物作品接口只返回字符串），并统一换成 `/r/400/` 缩放版 | 改返回给模型的作品、人物、角色、章节、评论字段 |

**8 个错误码**：`INVALID_INPUT`、`BGM_NOT_FOUND`、`BGM_AUTH_OR_NSFW_RESTRICTED`、`BGM_RATE_LIMITED`、`BGM_UPSTREAM_ERROR`、`BGM_NETWORK_ERROR`、`BGM_TIMEOUT`、`INVALID_RESPONSE`。

## 规范

**1. 只读是产品边界，不是临时省略。**

- **规则**：客户端只暴露 `v0` / `p1` 的查询；没有账户、凭据、收藏修改、目录创建任何入口。
- **为什么**：域入口写明「不感知 Pi、Web、会话与工具面」，工具面只通过这里取能力；多一条修改入口，就会绕过 10 个工具的全量可见面，模型可见能力与产品口径分叉。

**2. 数据域是叶子，不得反向依赖。**

- **规则**：只依赖自身与 Node / undici / zod 这类运行时库；不得 import `utils/agent`、`utils/web`、`utils/launcher` 或 `src/tools`。本域允许 `import type` 引用 `@bgm/contract`：本处只用类型导入，编译后擦除，不产生运行时边，也不构成反向依赖。
- **为什么**：它被工具面与 Web 同时消费，反向即成环，环上模块的初始化顺序不确定。

**3. 分页用 `page.nextOffset`，不把 estimated 当精确值。**

- **规则**：`records.ts` 的 `buildPageMeta` 给出 `nextOffset` 与 `hasMore`；搜索的 `total` 是估计值，`totalKind` 标明来源。
- **为什么**：上游搜索不保证总数精确，续页只认偏移量；把估计值当全站数量，回答里会出现自相矛盾的数字。

**4. 跨工具共用的投影放这里，单工具专有的投影放工具文件。**

- **规则**：`entities.ts` 只放被两个及以上工具使用的投影；只有一个工具用的字段裁剪写在 `tools/impl/read/<工具>/execute.ts`。
- **为什么**：`formatSubjectSummary` 同时被 search、browse、relations、collections 使用；反过来把单工具投影上提，会让数据域跟着单个工具的迭代节奏走。

**5. 代理只有一个实例，且不提供手动开关。**

- **规则**：`AutoProxyManager` 由 `launcher/setup/network.ts` 的 `proxyManager()` 建一次，`BangumiClient` 与 Pi 传输共用；不新增手动代理参数。
- **为什么**：各建一份会让同一条判定分裂成两套行为，同一会话里数据请求与模型请求走不同线路。

## 边界

不覆盖：工具契约、分派与呈现（[tools](../../tools/index.md)）；工具注册与 Pi 接入（[agent](../agent/index.md)）；HTTP 与 SSE 的连接与鉴权（[web](../web/index.md)）；前端渲染（`web/src/**`）。
