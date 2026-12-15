# tools：工具面

## 功能介绍

模型看到的全部能力都在这一层：**11 个只读查询工具 + 9 个本机订阅、规则、AGE 与下载工具 + 0 个展示工具**。这是日常迭代的主入口——加能力、改参数、改中文标题都从这里开始。

查询工具一个工具一个文件夹（`impl/read/<工具>/`），固定四个文件：`index.ts` 只声明 `name`、`description`、`presentation`、`results` 并整合 `schema`、`api` 与 `execute`；`schema.ts` 只放 zod 输入契约；`execute.ts` 收纳执行逻辑（上游分派与载荷拼装）；`api.ts` 只声明上游 API 事实。`search/` 与 `browse/` 例外：它们不带 `index.ts`，是搜索与浏览的共享实现目录，分别被三个搜索工具与两个浏览工具引用。本机工具在 `impl/local/<工具>/`：订阅、规则、下载任务与 AGE 只放 `index.ts`、`schema.ts`、`execute.ts`，没有 `api.ts`，执行统一走与 Web 共用的业务服务；`get_releases` 放在 `impl/read/releases/`，按 bgmId 走 AniBT，结果进入 `releases` 卡片。

**11 个 `render_*` 展示工具已经整体退场**：查询结果由宿主投影成结构化 `data`，前端按 `toolName + data.kind` 直接渲染视图；正文里则按模型写的 `[[show:意图|参数]]` 标记，用 `packages/contract/src/show.ts` 的意图从会话池取数（见 [web 的 components 文档](../../../../web/docs/agents/components/index.md)）。

全部工具在 `lib/catalog.ts` 汇总成 `BANGUMI_TOOLS`，`src/launcherMain.ts` 只从这里取清单注入宿主。Pi 的注册定义、工具目录与过程区标题都由 `utils/` 从这份清单投影，这一层不再交出注册函数或目录；给模型的路由文案在 [prompt](../prompt/index.md)，不在这一层。

工具的使用约定（默认展示意图、字段口径、调用示例）也不在这一层：写在 `bangumi/src/prompt/tools/<工具>.ts`，一个工具一个文件，调用后才随结果进入上下文；本层只声明 `name`、`description`、`presentation`、`schema`、`results` 与 `api`。11 个查询工具的场景文案在 `@bgm/contract` 的 `TOOL_SCENARIOS`，9 个本机工具的场景由 `TOOL_ROUTING` 手写补充；系统提示词的 `<tool_routing>` 由它们共同渲染，配置页也直接读它。新增工具时两处要一起改，`launcherMain` 的对账会在漏写契约时让启动失败；`results` 必须与 `@bgm/contract` 的 `RESULT_SPECS` 对得上，`assertToolResultCoverage` 在启动时校验「每个声明都有契约、每个契约都有工具、每个请求类型都挂到一个结果上」。

它只依赖 `utils/bangumi`（客户端与投影）与 `utils/contract`（`BangumiTool` 声明形状），不依赖 agent、web、launcher——工具是被注入的，不是被底层发现的。

## 读法

1. **改一个工具的输入** → `impl/read/<工具>/schema.ts`，只动 zod 与字段说明。
2. **改一个工具的行为** → `impl/read/<工具>/execute.ts`，上游分派与载荷拼装都在这里。
3. **改工具名、中文标题、摘要字段** → `impl/read/<工具>/index.ts` 的 `defineTool` 声明。
4. **加一个查询工具** → 新建 `impl/read/<工具>/` 四文件，再到 `lib/catalog.ts` 的 `BANGUMI_TOOLS` 登记；**加一个本机工具** → 新建 `impl/local/<工具>/` 三文件，写操作把 `presentation.effect` 写 `write`，同样在 `BANGUMI_TOOLS` 登记，并补 `prompt/tools/<工具>.ts` 契约。
5. 先看 `lib/contract.ts` 的 `defineTool` 形状，再读具体工具。
6. **查某个查询工具请求什么、对应 bgm.tv 哪个页面** → `impl/read/<工具>/api.ts` 与 [queries](queries.md)。

## 查询工具与上游

| 工具 | 文件夹 | 覆盖的上游 |
|---|---|---|
| `search_subjects` | `bangumi/src/tools/impl/read/search-subjects/` | `/v0/search/subjects` |
| `search_persons` | `bangumi/src/tools/impl/read/search-persons/` | `/v0/search/persons` |
| `search_characters` | `bangumi/src/tools/impl/read/search-characters/` | `/v0/search/characters` |
| `get_releases` | `bangumi/src/tools/impl/read/releases/` | AniBT `/api/anime/groups?bgmId=`（共享资源服务） |
| `get_calendar` | `bangumi/src/tools/impl/read/get-calendar/` | `/calendar` |
| `browse_subjects` | `bangumi/src/tools/impl/read/browse-subjects/` | `/v0/subjects` |
| `get_details` | `bangumi/src/tools/impl/read/details/` | `/v0/subjects/{id}`、`/v0/persons/{id}`、`/v0/characters/{id}`、`/v0/episodes/{id}` |
| `get_relations` | `bangumi/src/tools/impl/read/relations/` | `/v0/subjects/{id}/{...}`、`/v0/persons/{id}/{...}`、`/v0/episodes` |
| `get_subject_comments` | `bangumi/src/tools/impl/read/comments/` | `/p1/subjects/{id}/comments` |
| `get_user_collections` | `bangumi/src/tools/impl/read/collections/` | `/v0/users/{username}/collections` |
| `resolve_age` | `bangumi/src/tools/impl/local/age/` | AGE 搜索与详情页（共享 AgeService） |
| `get_subscriptions` | `bangumi/src/tools/impl/local/subscriptions/` | 本地 `bgm-subscriptions.json`；`refresh=true` 只刷新 AniBT 快照 |
| `manage_subscription` | `bangumi/src/tools/impl/local/manage/` | 只写本地 `bgm-subscriptions.json`，不调外部写接口 |
| `get_subscription_options` | `bangumi/src/tools/impl/local/subscription-options/` | 共享资源服务返回规则可选项 |
| `preview_subscription` | `bangumi/src/tools/impl/local/subscription-preview/` | 共享下载服务只读预览规则 |
| `update_subscription_rule` | `bangumi/src/tools/impl/local/subscription-update/` | 保存本机规则并返回检查结果 |
| `check_subscription` | `bangumi/src/tools/impl/local/subscription-check/` | 立即检查订阅，可能按规则提交下载 |
| `get_downloads` | `bangumi/src/tools/impl/local/downloads/` | 共享下载服务读取任务与连接状态 |
| `manage_download` | `bangumi/src/tools/impl/local/download-task/` | 共享下载服务暂停/继续/重试/定位/移出，不删文件 |
| `test_download_connection` | `bangumi/src/tools/impl/local/connection/` | 用已保存设置测试 qBittorrent 连接 |

搜索与浏览三条、两条共用的实现分别在 `impl/read/search/` 与 `impl/read/browse/`，只放 `schema.ts`、`execute.ts`、`api.ts`，不对外声明工具。

每个查询工具的上游端点、请求参数与可回链的 bgm.tv 页面见 [queries](queries.md)。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/tools/index.ts` | 唯一导出面：`BANGUMI_TOOLS` | 入口注入 |
| `bangumi/src/tools/lib/catalog.ts` | 有序清单：11 个查询工具 + 9 个本机工具 | 加查询工具、加本机工具、调声明顺序 |
| `bangumi/src/tools/lib/coverage.ts` | `assertToolResultCoverage`：工具声明的 `results` 与 `RESULT_SPECS` 双向对账，并校验每个 api 请求类型的 `resultKind` 归属 | 加结果种类、排查启动失败 |
| `bangumi/src/tools/lib/contract.ts` | `defineTool`（含必填的 `results`）、`rejectUnexpectedFields`、`SUBJECT_TYPE` | 加共享输入原语 |
| `bangumi/src/tools/impl/read/<工具>/index.ts` | 单工具声明：name、description、presentation、results，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 / 结果种类 |
| `bangumi/src/tools/impl/read/<工具>/schema.ts` | 单工具 zod 输入契约与字段说明 | 改参数 |
| `bangumi/src/tools/impl/read/<工具>/execute.ts` | 单工具执行：模式互斥、上游分派与载荷拼装 | 改行为 |
| `bangumi/src/tools/impl/read/<工具>/api.ts` | 上游 API 事实：端点、入参、出参示例、`resultKind` 与由模板渲染的页面 | 改工具页 API 视图、改页面映射 |

## 规范

**1. 查询工具一个文件夹，四个文件职责固定。**

- **规则**：`index.ts` 只声明并整合，`schema.ts` 只放 zod 契约，`execute.ts` 只放执行逻辑，`api.ts` 只放上游 API 事实。
- **为什么**：四份职责各自单点修改——改参数只动 `schema.ts`、改行为只动 `execute.ts`、改标题只动 `index.ts`、改工具页的端点与示例只动 `api.ts`；执行逻辑写回 `index.ts` 后，契约、文案与业务逻辑会重新混在一处。

**2. 呈现规格与工具声明同文件，工具族归契约。**

- **规则**：`presentation`（中文标题、`summaryKeys`、`group` / `effect`）写在 `impl/read/<工具>/index.ts`；工具族不写在这里，由 `packages/contract/src/tool-family.ts` 的 `TOOL_FAMILY` 按工具名给出，目录组装时取用，未登记即启动失败。
- **为什么**：前端预览与宿主过程区必须用同一张族表；分两处就会漂成两个来源。改名或换摘要字段时，声明与展示仍需一起改；漏改时过程区回退「工具调用」，且没有红灯。

**3. 工具名、参数与结果种类是模型契约，改它等于改协议。**

- **规则**：11 个查询工具名、9 个本机工具名、参数名与 `results` 里的 kind 逐字固定。新增能力优先扩展现有工具的字段，不新起同义工具；只有用户意图确实不同才拆成新工具（搜索按作品/人物/角色拆，浏览按放送/分类拆，订阅、规则预览、检查与下载任务按动作边界拆）。
- **为什么**：模型按名字与参数调用，`TOOL_ROUTING`（见 [prompt](../prompt/index.md)）也按它们写，改名会让模型按旧路由调用；kind 同时是前端路由与回链的键。改掉其中一个，都会让另一侧静默失配。

**4. 工具面只增不改的能力边界。**

- **规则**：不增加 Bangumi 修改类工具、账户凭据通道、NSFW 与私有收藏读取，也不恢复按需发现；本机工具只写本机文件与 qBittorrent，不碰 Bangumi 账户，模型可见工具固定为 11 个查询工具 + 9 个本机工具。模型没有直接添加下载任务的工具；删除本地文件只能在原页面的移出确认里勾选。
- **为什么**：匿名公开只读是既定产品口径，工具清单就是这条口径的可执行版本。

**5. 结果种类只声明一次，并与跨端契约对账。**

- **规则**：一个工具产出的每种 kind 写进它的 `results`；kind 的归属工具、默认展示意图与站点回链只在 `packages/contract/src/results.ts` 的 `RESULT_SPECS` 写一次；api 的每个请求类型用 `resultKind` 挂到对应结果。`assertToolResultCoverage` 在启动时双向对账。`releases` 的默认意图是 `releases`，正文用 `[[show:releases|bgm=…&ids=…]]` 引用。
- **为什么**：kind 是宿主产出、前端路由与回链的共同键；两边各写一份时，漏声明的 kind 会静默回落成 JSON 文本，漏挂的请求类型会让工具页指向错页面，而 `tsc` 不会报。

## 边界

不覆盖：系统提示词的路由文案（[prompt](../prompt/index.md)）；HTTP 客户端、错误码与实体投影（[bangumi](../utils/bangumi/index.md)）、代理判定（[proxy](../utils/proxy/index.md)）；声明到 Pi 定义的投影（[agent](../utils/agent/index.md)）；工具目录与过程区呈现（[launcher](../utils/launcher/index.md)、[web](../utils/web/index.md)）。
