# web：浏览器服务端

## 功能介绍

宿主侧的浏览器服务：**回环 HTTP + SSE**，把同一套会话状态下发给浏览器。各目录分工是死的——`server.ts` 只留连接、鉴权与帧下发；命令表、请求体解析、响应头、静态托管各自成文件。

浏览器只做两件事：提交命令（`POST /api/...`）与展示宿主下发的文本（`GET /api/events`）。**会话归属、工具执行、模型请求都在宿主**。本应用只读公开资料：不读取 Bangumi 账户私有数据，`/api/credentials` 收的是**模型提供方的 API Key**，与 Bangumi 账户无关；`/api/profile` 存的是用户自己填的公开 username，只用于第一人称查公开收藏，同样不碰登录与私有数据。

**帧只有五种**（`ServerEvent`，定义在 `packages/contract/src/protocol.ts`）：`state`（自愈通道，全量标量 + 要更新的 `items`）、`stream`（只带正文/思考增量）、`sessions`、`subscriptions`（订阅增删或刷新后的完整列表）、`fatal`。鉴权只管回环：只监听 `127.0.0.1`，启动时生成 32 字节一次性令牌，`GET /?token=…` 换 `HttpOnly; SameSite=Strict` Cookie（或 `x-bgm-token` 头），`Host` 必须是回环；端口被占用最多向后顺延 20 个（`PORT_ATTEMPTS`）。

## 读法

1. 加或改一条浏览器命令 → `api-routes.ts` 的路由表与 handler；字段校验用 `http-input.ts` 的原语。
2. 改帧的内容或节奏 → `server.ts` 的 `takeFreshItems` / `takeLiveDelta` 与 `FLUSH_MS`。
3. 改「一个会话里发生什么」→ `session.ts`（Pi 事件 → 条目；命令 → Pi 会话 API）。
4. 改「多个会话怎么登记与切换」→ `session-manager.ts`。
5. 改过程区工具卡片的标题与结果 → `tool-view.ts`；呈现规格不在这里，由 `installToolCatalog` 注入。
6. 改静态资源托管与安全头 → `static-assets.ts` / `http-response.ts`。
7. 外部（`bangumi/src/utils/launcher/`、`bangumi/src/tools/impl/local/`）要用本目录的能力 → 只从 `bangumi/src/utils/web/index.ts` 引，不按内部文件路径引。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/web/index.ts` | **目录唯一出口**：`startWebTerminal`、`WebSessionManager`、`installToolCatalog`、`readProfile` 与订阅读写；外部不按内部文件路径引 | 宿主装配、本地订阅工具 |
| `packages/contract/src/protocol.ts` | **跨端类型唯一来源**：`TranscriptItemView`（九种 `kind`）、`MessageBlock`、`ServerEvent`、全部命令载荷与 `ToolCatalogView` | 改协议 |
| `packages/contract/src/message-blocks.ts` | 载荷 → 内容块：`blocksFromContent` / `blocksFromMessage` / `reasoningTextFrom` / `toolCallsFrom` | 改块投影 |
| `bangumi/src/utils/web/video-stream.ts` | `/api/downloads/stream` 根据任务和文件标识取流，`/api/library/stream` 根据当前扫描标识取流，两者都经回环鉴权，GET / HEAD 支持单段 Range，断开即释放句柄 | 改本地播放、拖动或视频响应头 |
| `bangumi/src/utils/web/server.ts` | 连接、鉴权、帧下发与只读 GET（`/api/state`、`/api/models`、`/api/providers`、`/api/profile`、`/api/collections`、`/api/subscriptions`、`/api/downloads`、`/api/sessions`、`/api/commands`、`/api/tools`、`/api/prompts`、`/api/events`）；`startWebTerminal` / `takeFreshItems` / `takeLiveDelta` | 改 SSE、鉴权与只读目录接口 |
| `bangumi/src/utils/web/session.ts` | **一个会话的视图状态机**：Pi 事件 → 条目；浏览器命令 → Pi 会话 API（提交、取消、换模型、思考强度、模型密钥、提供方详情、目录刷新、自定义提供方、删除自定义提供方、本人账号的读与存）。`ToolResultView.data` 承载工具结构化载荷，宿主不解释；`text` 仍是降级通道。`blank`（两侧都没有内容）是草稿会话的唯一口径，`summary()` 把它随会话列表下发。目录读取按数据来源拆成四个视图：`modelsView`（内存）、`providersView`（内存 + 一次 models.json）、`sessionsView`（扫会话目录）、`commandsView`（扩展命令与技能）——打开设置只走前两个，不再被会话扫描拖慢；`profileView` / `setProfile` / `clearProfile` 直接读写隔离目录里的账号文件，`collectionsView` 读公开动画收藏。`agent_settled` 后触发一次追问推荐，`openTurn()` 清掉旧轮次的推荐。评估脚本也在这里：`runEvalCase` 逐轮提交，每轮把步骤与指标记进 `evalProgress`，`evalProgressView()` 供弹窗轮询 | 改条目、历史重建、命令行为、追问推荐触发、评估进度、本人账号 |
| `bangumi/src/utils/web/session-manager.ts` | 多会话登记与切换：`{ runtime, web }`，同一会话复用同一运行时；新会话复用首个运行时的 `modelRuntime`；`new` 请求先复用已有草稿会话，没有才建；`models` / `providers` / `sessionList` / `commands` 四个只读视图与 `refreshCatalog`、`addCustomProvider`、`providerDetail`、`removeCustomProvider`、`collectionsView` 都转发到当前会话的 Pi 运行时；`WebServices` 持有下载服务与自动检查调度，关闭时一并清理 | 改开会话、切会话、只读目录、刷新模型目录、自定义提供方、本人收藏、下载服务生命周期 |
| `bangumi/src/utils/web/custom-provider.ts` | 自定义提供方的配置辅助：`normalizeBaseUrl` / `normalizeModels` / `providerIdFrom`（从主机名派生 id）/ `readModelsConfig` / `writeModelsConfig`（写前留 `.bak`，坏 JSON 直接拒绝、不改原文件）/ `customProviderIds`（目录里标出哪些是自定义提供方） | 改中转站校验、id 规则或 models.json 读写法 |
| `bangumi/src/utils/web/profile.ts` | 本人账号文件 `bangumi-profile.json`（与 models.json 同目录）：`normalizeUsername` 校验字母/数字/下划线、`readProfile` 缺失或损坏按未配置处理、`writeProfile` 传 `null` 表示清除 | 改账号文件格式或校验规则 |
| `bangumi/src/utils/web/collections.ts` | **本人动画收藏读取**：`readMyCollections(agentDir)` 读本机账号的公开动画在看（`type=3`）与想看（`type=1`），按 50 条一页翻到 300 条上限并投影成 `MyCollectionsView`；同时读一次 `/v0/users/{username}` 取昵称与头像，资料失败时这两个字段为 null 且不影响收藏；未配置账号时返回空列表；每次新建 `BangumiClient` 并在 `finally` 关闭 | 改主页数据来源、条数上限或字段投影 |
| `bangumi/src/utils/web/subscriptions.ts` | **本地订阅**：读写 `<agentDir>/bgm-subscriptions.json`（`version` + `items`，上限 500），`addSubscription` 先按 bgmId 拉一次 AniBT 存快照再落盘，`refreshSubscriptions` 按上次检查时间从旧到新串行刷新前 N 条、失败保留旧快照并记 `failed`，`removeSubscription` 只删本机记录（`services.ts` 顺带清掉这条订阅的移出记录）；`download` 规则与 `lastError` 随订阅落盘，旧文件缺字段按仅订阅处理；展示快照只留最近 3 条，完整候选由 downloads 域使用 | 改订阅文件格式、刷新策略、状态合并、旧数据兼容 |
| `bangumi/src/utils/web/nine.ts` | 作品填表的公开搜索与封面读取。`/api/nine/search` 通过 Bangumi v0 按关键词分页搜索，每页最多 12 条。medium 默认 anime；manga 以书籍类型和漫画标签请求，返回时只保留漫画平台。页码依据上游结果，过滤后可能少于 12 条。`/api/nine/cover` 仅接受指定域名和路径的封面，限制响应大小并返回绘图用的 data URL。两条路由均为全局 POST，无需创建模型会话。 |
| `bangumi/src/utils/web/api-routes.ts` | **命令表**：`GLOBAL_API_ROUTES`（`/api/nine/search` / `/api/nine/cover` / `/api/session/new` / `/api/session/resume` / `/api/catalog/refresh` / `/api/catalog/custom-provider` / `/api/catalog/custom-provider/remove` / `/api/subscriptions/add` / `/api/subscriptions/remove` / `/api/subscriptions/refresh` / `/api/subscriptions/update` / `/api/subscriptions/check` / `/api/subscriptions/options` / `/api/subscriptions/preview` / `/api/subscriptions/resources` / `/api/age/resolve` / `/api/downloads/status` / `/api/downloads/settings` / `/api/downloads/test` / `/api/downloads/add` / `/api/downloads/pause` / `/api/downloads/resume` / `/api/downloads/retry` / `/api/library/scan` / `/api/library/delete` / `/api/downloads/videos` / `/api/downloads/reveal` / `/api/downloads/remove` / `/api/eval/run` / `/api/visual/run` / `/api/visual/approve` / `/api/interaction/run` / `/api/regression/run` / `/api/regression/full` / `/api/regression/sample` / `/api/regression/session`），`SESSION_API_ROUTES` 8 个（`submit` / `cancel` / `model` / `thinking` / `credentials` / `credentials/clear` / `credentials/detail` / `profile`），`GET_API_ROUTES` 覆盖只读目录、订阅列表、下载视图、回归目录、检查项最近结果与批次报告；键取自 `@bgm/contract` 的 `API_PATHS`，与浏览器共用一份 | 加命令、改字段上限 |
| `bangumi/src/utils/web/http-input.ts` | `readJsonBody`（64 KiB 上限，超限 `req.destroy()`）、`objectValue` / `textValue` / `textList` / `booleanValue` | 改请求体解析与字段校验 |
| `bangumi/src/utils/web/http-response.ts` | `sendJson` / `sendText` / `SECURITY_HEADERS` | 改安全头 |
| `bangumi/src/utils/web/static-assets.ts` | 静态托管：MIME 白名单、路径双重校验、SPA 兜底只对无扩展名路径 | 改前端产物托管 |
| `bangumi/src/utils/web/tool-view.ts` | 工具调用 → 视图：`installToolCatalog` 注入的目录提供中文标题与摘要字段，未知工具回落「工具调用」；`toolOutcome` 把信封内层载荷透传成 `ToolResultView.data`；失败文案先取 `details.error.message`（带 `code`），取不到时取 `content` 文本首行（clamp 200 字），最后才回落「工具执行失败。」，`details` 是空容器（`{}` / `[]`）时不再被序列化成正文 | 改过程区显示、改失败文案 |
| `bangumi/src/utils/web/metrics.ts` | **轮次指标的唯一聚合处**：`unionMs` 合并重叠区间，`turnMetrics` 把一轮拆成思考 / 工具 / 模型三段互斥墙钟并算首 token 与最慢工具 | 改分段口径、加一个指标字段 |
| `bangumi/src/utils/web/eval/index.ts` | **评估器出口**：用例（`cases.ts` 18 条直调 + 8 条冒烟；`prompts.ts` 15 条组件 + 26 条需求）、断言判定（`checks.ts`）、指标预算（`budgets.ts`）、步骤投影（`steps.ts`）、回放数据（`fixtures.ts`）与执行器（`run.ts`）；`/api/eval/cases`、`/api/eval/run` 与 `/api/eval/progress` 都只走它 | 加用例、加断言类型、补回放数据、改步骤粒度 |
| `bangumi/src/utils/web/visual/` | **视觉回归**：用例（`cases.ts`，121 条：9 条 SubjectList 容器与行为 + 15 条 SubjectCards 模板形态 + 10 条 Tiles 模板形态 + 12 条 CharacterGroups 模板形态 + 73 条其余模板形态 + 2 条自检；每条断言带一句说明，期望值由 `describeAssert` 统一拼）、浏览器定位、代理与启动（`utils/web/browser.ts`）、PNG 编解码（`png.ts`）、YIQ 逐像素比对（`diff.ts`）、基线/产物/进度/测试记录（`store.ts`：全量执行落一份记录，保留最近 20 份）、执行器（`run.ts`：先截图再跑断言、断言全跑不早停、视觉与断言两个结论分开回传）与出口（`index.ts`）。`/api/visual/cases`、`/api/visual/progress`、`/api/visual/baseline`、`/api/visual/image`、`/api/visual/run` 与 `/api/visual/approve` 都只走它 | 加组件用例、加模板用例、加断言、改阈值、改执行步骤、改记录保留、排查截图差异 |
| `bangumi/src/utils/web/interaction/` | **交互回归**：场景目录、浏览器执行、组件断言、独立会话与步骤记录，页面和 CLI 共用 | 改点击流程、加跳转断言 |
| `bangumi/src/utils/web/regression/` | **全量回归**：`catalog.ts` 把交互与视觉用例拼成统一清单（品类、聚合键、输入参数、有无示例图）并带上场景；`scenarios.ts` 把原始用例按模块与业务场景聚成检查项（断言 / 视觉 / 交互），场景与检查项 ID 稳定、文案可读，并导出映射审计；`checks.ts` 把底层结果拆成检查项独立结论（缺基线与执行失败按阻塞）；`results.ts` 从交互历史与视觉产物恢复检查项最近结果（一次遍历产物目录，视觉按运行目录名取最新，旧产物缺少 `at` 也能恢复）；`reports.ts` 按批次落盘报告（`runtime/interaction/reports/`，保留最近 20 份）并持有执行进度；`run.ts` 按检查项或原始用例执行，同一计划内同一用例只跑一次，单次不写报告；`index.ts` 是对外出口。`/api/regression/cases`、`/api/regression/results`、`/api/regression/progress`、`/api/regression/reports`、`/api/regression/scene`、`/api/regression/run`、`/api/regression/full` 都走它 | 改全量顺序、加品类、加场景、改检查项文案、改报告保留、改示例图位置 |
| `bangumi/src/utils/web/error-view.ts` | `exceptionErrorView`：异常 → 脱敏文本 + 结构化诊断 | 改错误呈现 |
| `bangumi/src/utils/web/suggest.ts` | **追问推荐**：系统提示词按「能做到的事 / 做不到的事（连提都不要提）+ 合格示例」写、`shouldSuggest()` 判定、`generateSuggestions()` 独立调用与候选解析（对象优先、数组兜底、越界词丢弃）；排除词分两层——`WRITE_OR_PRIVATE`（我的收藏 / 我的评分 / 打分 / 标记 / 想看 / 看过 / 登录 / 账号 / 密码 / 私密 / 私有）与 `OFF_SITE`（官网 / 官方网站 / 前导页 / PV / 预告 / 配信 / 播放 / 下载 / 种子 / 磁力 / bilibili / B站 / 弹幕 / 销量 / 访谈 / 字幕组）；结果写进 `turn` 条目的 `suggestions` | 改推荐提示词、条数上限、截断与过滤 |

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

- **规则**：中文标题、工具族、摘要字段与分组来自 `installToolCatalog(catalog)` 注入的目录；`tool-view.ts` 只保留回退规格「工具调用」与结果裁剪。
- **为什么**：工具名与呈现规格的唯一来源是 `src/tools/`，再抄一张表就是第二个来源；注入缺失时统一退化成「工具调用」是有意的可观察降级。

**5. 帧不确定就发全量 `state`。**

- **规则**：`takeLiveDelta` 在无法证明「只是增量」时返回 `null`，调用方改发全量；`takeFreshItems` 处理整体替换、新条目与 `version` 变化导致的条目原地更新。
- **为什么**：能算增量的前提是 `message-blocks` 对未变的块做了结构共享；猜错会丢内容，而全量帧的代价只是带宽。

**6. 离线客户端必须立刻摘掉。**

- **规则**：心跳 15s 同时承担探活；`writableEnded` / `destroyed` 或写入失败的客户端立即 `dropClient`。
- **为什么**：只发不摘会让客户端清单一直留着已关闭的标签页，后续广播与计数全部失真。

**7. 追问推荐挂在 `agent_settled`，与主对话隔离。**

- **规则**：`suggest.ts` 用一次独立模型调用产出候选，写进 `turn` 条目的 `suggestions`；`openTurn()` 递增代数、abort 旧请求并清空旧轮次的推荐；开关随 `/api/submit` 的 `suggest` 字段按轮携带。
- **为什么**：推荐是可选的附加信息，混进主对话会与回答质量互相拉扯；只有静默点能保证这一轮真的结束了（重试与压缩都已收尾）。
- **后果**：把生成放进主 loop 或 `agent_end`，会在重试/压缩期间产出过期建议，且无法单独超时与取消。

**8. 指标只在轮次收尾算一次，前端不重算。**

- **规则**：`TurnMetricsView` 由 `session.ts` 的 `closeTurn` 调 `turnMetrics` 生成；思考与工具先做区间并集再求和，`modelMs` 取余量。前端只渲染，不重算分段。
- **为什么**：进行中的轮次时长还在增长，逐帧遍历全部条目是 O(n) 的重复开销；两处各算一份必然分叉，分叉后「界面数字」与「用例断言」说的不是同一件事。
- **后果**：分段之和大于总时长（重叠区间被重复计时），表现为比例条超过 100%；或流式期帧变粗、前端出现第二套口径。

**9. 评估只做机械判定。**

- **规则**：断言只留 `tool-used` / `tool-count` / `result-kind` / `result-contains` / `error-code` / `duration-ms` / `no-duplicate` 这几种；不引入模型评分与语义相似度。`tool` 用例直调 `execute` 并注入回放，`turn` 用例才经过模型，且不进 `check` 链。
- **为什么**：回归门禁要的是确定性——同样输入必然同样输出，红灯才可信；模型评分会随模型版本漂移，把它放进 `check` 链等于每次升级模型都变红。
- **后果**：把需要模型的用例塞进 `check` 链，本地提交被网络与额度卡住，红灯变成环境噪音。

**10. 步骤只给一行摘要，不返正文。**

- **规则**：`stepsOf` 把一轮压成「输入 → 思考 → 工具 → 回答」，每步只带标题、首行摘要（≤60 字）与耗时；不返工具结果正文。评估进度按轮累积，`/api/eval/progress` 每次返回已完成的轮次。
- **为什么**：弹窗一屏要放两轮以上，长文本会把「步骤」挤成文字流；进度按轮更新而不是等整套脚本，是因为模型跑一轮就可能十几秒，用户需要看到它确实在走。
- **后果**：把工具结果整包下发，弹窗响应体会涨几倍，且首屏渲染被长文本拖慢。

**11. 视觉基线按平台分开，且必须让浏览器走系统代理。**

- **规则**：基线落在 `web/visual/baselines/<平台>/<组件>/<用例>.png`；执行器固定有头运行，不再区分无头模式，截图按 `deviceScaleFactor: 2` 输出，详情按 CSS 尺寸显示。执行器用 `AutoProxyManager` 取系统代理交给 Playwright（它默认不读系统代理），并在截图前等全部 `<img>` 有结果；有封面没加载出来就把这次执行判成 `error`，不允许当基线。`/api/visual/progress` 用 `?session=1` 只返回本次进程内的结果，不读磁盘历史；回归页恢复结果走 `/api/regression/results`。参数面板的原始载荷框默认折叠，执行器先点 `data-lab-raw-toggle` 展开，再填 `data-lab-raw`。**两条打开路径**：组件用例走 `?tab=lab&kind=&case=`，写载荷后截 `data-lab-preview`；模板用例走 `?tab=template&template=&templateCase=`，不写参数（props 在前端模板用例表），截 `data-template-preview`；`shot: 'none'` 的用例只等元素 `attached`，空模板高度为 0 等不到可见。
- **为什么**：视觉回归的全部价值在「同条件可复现」——让图片依赖裸网络，红灯就只是环境噪音；而封面图床在需要代理的机器上直连不通，不交代理就永远截到裂图。
- **后果**：不交代理则基线里全是裂图，看着「通过」而线上封面早坏了；跨平台混用同目录基线也会因字体差异整片变红。

**12. 断言与截图是两个独立结论，各给一次。**

- **规则**：执行顺序固定为「等图 → 截图 → 断言 → 比对基线」；断言只读 DOM，失败也照常截图。一条用例的断言全部跑完再汇总，不早停，失败的逐条标出。结果里 `status` 是整体判定（断言失败即 `error`），`visualStatus` 单独说截图那一块；回归页按 `assertions` 逐条给断言结论、按 `visualStatus` 给视觉结论，两个检查项各一个状态。清单投影带 `asserts`（说明、选择器、期望值），前端只按顺序对齐，不拼文案、不重算通过与否。
- **为什么**：断言失败挡掉截图后，弹窗里「行为错了」和「界面长什么样」只剩一半信息；早停则让后面几条永远没有结论，改一条跑一次才能看全。
- **后果**：把两块合成一个状态，视觉通过而断言失败时弹窗会说「执行失败」，看的人分不清是哪儿坏了。

**13. 测试记录只在全量执行时落，且跟着产物一起清。**

- **规则**：记录由全量执行结束时的执行器写，内容是「每条用例的完整结论 + 它属于哪个模板/组件」，不只存执行 ID；只保留最近 20 份，写新记录时把被裁掉的那几份独占的产物目录一起删掉，仍被保留记录引用的不动。单条与部分执行不落记录，CLI 也不落。
- **为什么**：记录要能独立回看，把结论寄存在会被清掉的产物上等于没记录；不清理则 `runtime/visual` 会无限涨（本机已经几百份）。
- **后果**：只存索引时产物一清历史就成了空壳；只追加不清理时磁盘只增不减，删记录也不回收截图。

## 用例矩阵

视觉层按「模板」计量形态，业务投影按「单测」计量字段；视觉目录覆盖 12 个模板，业务场景另见交互回归。

作品搜索（`subject_search`，基线分组 `SubjectList`）：

| 场景 | 用例 | 判定 |
|---|---|---|
| 正常：八条结果走清单行 | `subject-search@baseline` | 截图 + 5 条断言 |
| 正常：三条结果走卡片墙 | `subject-search@cards-3` | 截图 + 5 条断言 |
| 空结果 | `subject-search@empty` | 截图 + 2 条断言 |
| 非法数据类型 | `subject-search@wrong-type` | 截图 + 2 条断言 |
| 调用失败 | `subject-search@error` | 截图 + 1 条断言 |
| 未登记种类 | `subject-search@unknown-kind` | 截图 + 2 条断言 |
| 空结果 + 未登记工具 | `subject-search@empty-unknown-tool` | 截图 + 1 条断言 |
| 链接地址 | `subject-search@link` | 3 条断言，不截图 |

作品卡片（模板 `subject-cards`，基线分组 `SubjectCards`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 卡片墙：单条 | `cards-1` | 截图 + 2 条断言 |
| 卡片墙：满四列 | `cards-4` | 截图 |
| 卡片墙：可选字段全缺 | `cards-empty-fields` | 截图 + 7 条断言 |
| 卡片墙：0 分与 0 名次 | `cards-zero-values` | 截图 + 6 条断言 |
| 卡片墙：五条照排 | `cards-5` | 截图 |
| 卡片墙：字段组合矩阵 | `cards-field-matrix` | 截图 + 23 条断言 |
| 卡片墙：超长标题 | `cards-text-edges` | 截图 + 4 条断言 |
| 清单行：单条 | `rows-1` | 截图 |
| 清单行：五条 | `rows-5` | 截图 |
| 清单行：超长标题 | `rows-long-text` | 截图 + 5 条断言 |
| 清单行：中文名与原名相同 | `rows-same-name` | 截图 + 4 条断言 |
| 清单行：字段组合矩阵 | `rows-field-matrix` | 截图 + 24 条断言 |
| 空数组 | `empty` | 不截图，6 条断言 |
| 底部外链 | `footer` | 截图 + 2 条断言 |
| 空数组：清单行带页脚 | `empty-rows-footer` | 不截图，6 条断言 |

头像砖（模板 `tiles`，基线分组 `Tiles`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 六块：示例形态 | `default` | 截图 + 8 条断言 |
| 空数组 | `empty` | 不截图，5 条断言 |
| 单块 | `single` | 截图 + 1 条断言 |
| 十二块：换行 | `many` | 截图 + 1 条断言 |
| 副行全空 | `meta-blank` | 截图 + 3 条断言 |
| 封面全缺 | `image-blank` | 截图 + 2 条断言 |
| 链接全缺 | `url-null` | 截图 + 3 条断言 |
| 超长名称 | `name-long` | 截图 + 4 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 10 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

角色分组（模板 `character-groups`，基线分组 `CharacterGroups`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 四组：示例形态 | `default` | 截图 + 10 条断言 |
| 空数组 | `empty` | 不截图，5 条断言 |
| 单条：一个主角 | `single` | 截图 + 2 条断言 |
| 十二角色：三组 | `many` | 截图 + 4 条断言 |
| 定位全缺 | `group-null` | 截图 + 4 条断言 |
| 说明全为作品 | `note-work` | 截图 + 6 条断言 |
| 说明全缺 | `note-null` | 截图 + 3 条断言 |
| 链接全缺 | `url-null` | 截图 + 5 条断言 |
| 超长角色名 | `name-long` | 截图 + 3 条断言 |
| 主角组换配角 | `lead-switch` | 截图 + 6 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 8 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

演职员分组（模板 `staff-groups`，基线分组 `StaffGroups`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 9 条断言 |
| 空数组 | `empty` | 不截图，5 条断言 |
| 职位全缺 | `group-null` | 截图 + 4 条断言 |
| 集数全缺 | `eps-missing` | 截图 + 2 条断言 |
| 链接全缺 | `url-null` | 截图 + 3 条断言 |
| 超长人名 | `name-long` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 8 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

章节网格（模板 `episode-grid`，基线分组 `EpisodeGrid`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 8 条断言 |
| 空数组 | `empty` | 不截图，5 条断言 |
| 类型全缺 | `group-null` | 截图 + 4 条断言 |
| 中文名全缺 | `name-cn-missing` | 截图 + 2 条断言 |
| 链接全缺 | `url-null` | 截图 + 3 条断言 |
| 超长标题 | `name-long` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 11 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

收藏行（模板 `collection-rows`，基线分组 `CollectionRows`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 9 条断言 |
| 空数组 | `empty` | 不截图，4 条断言 |
| 短评全缺 | `comment-missing` | 截图 + 2 条断言 |
| 状态全缺 | `status-null` | 截图 + 3 条断言 |
| 评分全缺 | `rating-null` | 截图 + 2 条断言 |
| 超长标题 | `name-long` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 9 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

资源卡（模板 `release-rows`，基线分组 `ReleaseRows`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 9 条断言 |
| 空数组 | `empty` | 不截图，5 条断言 |
| 语言全缺 | `language-null` | 截图 + 3 条断言 |
| 分辨率全缺 | `resolution-null` | 截图 + 3 条断言 |
| 时间全缺 | `time-null` | 截图 + 3 条断言 |
| 超长字幕组 | `title-long` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 6 条断言 |

评论卡（模板 `comment-cards`，基线分组 `CommentCards`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 两条长评与短评 | `overflow` | 不截图，3 条断言 |
| 示例形态 | `default` | 截图 + 15 条断言 |
| 空数组 | `empty` | 不截图，4 条断言 |
| 主页全缺 | `home-null` | 截图 + 4 条断言 |
| 状态全缺 | `status-null` | 截图 + 2 条断言 |
| 评分全缺 | `rating-null` | 截图 + 3 条断言 |
| 截断提示全缺 | `cutnote-null` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 7 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

作品详情（模板 `subject-detail`，基线分组 `SubjectDetail`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 23 条断言 |
| 主栏区块全空 | `empty-sections` | 截图 + 4 条断言 |
| 简介为空串 | `summary-empty` | 截图 + 2 条断言 |
| 评分全缺 | `score-null` | 截图 + 2 条断言 |
| 类型标签全缺 | `tag-null` | 截图 + 2 条断言 |
| 侧栏全缺 | `aside-missing` | 截图 + 2 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 13 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

人物档案（模板 `dossier`，基线分组 `Dossier`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 11 条断言 |
| 资料行全空 | `empty-rows` | 截图 + 3 条断言 |
| 简介全缺 | `summary-null` | 截图 + 2 条断言 |
| 收藏数全缺 | `collects-null` | 截图 + 2 条断言 |
| 定位全缺 | `facts-null` | 截图 + 2 条断言 |
| 链接全缺 | `url-null` | 截图 + 3 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 7 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

章节摘要（模板 `episode-summary`，基线分组 `EpisodeSummary`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 11 条断言 |
| 集号全缺 | `number-null` | 截图 + 2 条断言 |
| 中文名全缺 | `name-cn-missing` | 截图 + 2 条断言 |
| 元信息全空 | `meta-empty` | 截图 + 4 条断言 |
| 简介全缺 | `summary-null` | 截图 + 2 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 4 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

放送表（模板 `airing`，基线分组 `Airing`）：

| 形态 | 用例 | 判定 |
|---|---|---|
| 示例形态 | `default` | 截图 + 8 条断言 |
| 单日模式 | `single-mode` | 截图 + 4 条断言 |
| 单日模式：多条不截断 | `single-many` | 截图 + 8 条断言 |
| 每列只留一条 | `cap-1` | 截图 + 4 条断言 |
| 评分全缺 | `score-null` | 截图 + 2 条断言 |
| 空数组 | `empty-days` | 截图 + 5 条断言 |
| 单日空数组 | `empty-single` | 不截图，4 条断言 |
| 字段组合矩阵 | `field-matrix` | 截图 + 7 条断言 |
| 底部外链 | `footer` | 截图 + 4 条断言 |

至此 12 个模板都有形态用例；评论卡补充 overflow 组合用例及两种窗口宽度下的键盘、点击与状态隔离验证。

0 分、0 名次、空串中文名等投影透传由 `web/src/components/views/template-cards/**/cards/*.test.ts` 断言（清单见 `web/docs/agents/checks/test.md`）；模板视觉层另以逐项断言检查字段组合、链接与形态，不是只靠截图。

长评展开与收起的交互用例覆盖 1440px 和桌面窗口最小宽度 960px。

未覆盖，显式留白：hover 与键盘焦点、深色主题、加载中与流式、封面加载失败态、无障碍角色与可访问名。

## 边界

不覆盖：前端渲染与样式（`web/src/**`，前端知识库在 `web/docs/agents/`）；工具实现（[tools](../../tools/index.md)）；模型请求与运行时装配（[agent](../agent/index.md)）；启动参数与 Web 入口分派（[launcher](../launcher/index.md)）。

评估用例的执行入口还有一条不进 HTTP 的路径：`bangumi/scripts/run-eval.mjs` 直接 import `dist` 里的执行器，供 `npm run check:eval` 手动跑；它只跑带回放的 `tool` 用例。评估**不进门禁**——对话用例要模型与真实上游，只在主界面的测试台浮窗里手动触发。对话脚本单条上限 300s，避免慢上游把整轮指标判成空。

视觉回归同理：`bangumi/scripts/run-visual.mjs` 有三个子命令（`test` / `reference` / `approve`），对应根脚本 `check:visual` 与 `visual:approve`；它需要宿主已在跑（默认 `http://127.0.0.1:8787`），访问令牌用 `--token` 或 `BGM_VISUAL_TOKEN` 传。执行器固定有头运行，不再有无头模式。视觉回归也**不进门禁**。

## 场景回归

- `regression/inventory.ts` 独立维护模板输入矩阵、结果边界、页面操作和会话要求。场景键与实际清单按用例 ID 交叉核验。移除执行器仍保留要求。CLI 通过仓库内的 `bangumi/scripts/regression-audit.mjs` 核对规则、断言与当批结果，默认报告待联调项，传入 `--strict` 将其也视为审计失败。
- 本地媒体回归复用 `interaction/home.ts` 的接口隔离。`interaction/media-fixture.ts` 用内存目录和 `bangumi/fixtures/playback.webm`（32 秒、64 × 48、2 fps 的无声 VP9 纯色样本）响应请求。浏览器实际解码，测试无需安装 FFmpeg。错误保持到界面显示提示后再解除，避免开发模式重复挂载提前消耗错误。
- `interaction/library.ts` 校验排序、搜索、空目录、重扫、删除范围与 500 个文件的批量上限。`interaction/media.ts` 校验跨入口续播、选集和快捷键、字幕与错误恢复。删除仅修改单条用例的内存列表，宿主文件行为另由 `bangumi/scripts/downloads.test.mjs` 在临时目录验证。
- `interaction/home.ts` 在浏览器拦截主界面全部 API 并模拟状态帧，验证下载暂停与继续、追番规则保存和对话中止后发送。`interaction/local.ts` 读取本机工具与提示词目录，隔离样本重试与重置，检查资源展开收起。页面流程不生成示例图。18 类结果验证失败恢复，14 类集合额外验证空结果恢复。

- `packages/contract/src/regression.ts` 固定 18 种公开查询输入与四层视图（原始用例、场景、检查项、恢复结果）。`session.ts` 按 RESULT_SPECS 查找注入工具，解析参数、执行并检查结果种类。只接收结果种类，拒绝未知值。`interaction/scenarios.ts` 通过浏览器验证载荷到 DOM 的实体对应及业务规则。回放使用前端结果样本，错误与临界值由显式变体构造。
- `interaction/cases.ts` 登记模板及工作台交互、组件回放、真实请求与用户流程；`interaction/flow.ts` 从正式输入框发起消息，按轮检查请求、返回身份、可见结果和跨轮关系。`session-manager.ts` 创建独立内存会话，结束后释放，不复用正常草稿。`interaction/history.ts` 保存最近 100 条和每条用例的最新结果至 `runtime/interaction/history.json`。
- `regression/scenarios.ts` 是场景映射的唯一登记处：视觉用例按 `@` 后的用例键成场景；交互用例按模板用例键归入同一场景（长评两个宽度归 `overflow`，链接用例归 `default`）；样本回放与真实请求按变体拆开；`template-switch` 归到 `workbench`；用户流程各自成场景。场景 ID 是 `<模块类别>:<模块键>:<场景键>`，检查项 ID 是 `<原始用例 ID>#<类别>`。页面操作按 page 和场景键聚合。实时数量以目录审计为准。
- `GET /api/regression/cases` 返回原始用例、场景和独立规则；`GET /api/regression/results` 恢复每个检查项的最近结果（交互看历史，视觉扫 `runtime/visual/*/meta.json`，一次遍历不按用例逐个扫；视觉最新以运行目录名为准，旧产物缺少 `at` 不再压住新结果）。`POST /api/regression/run` 接受 `checkIds` 或 `caseIds`：按检查项执行时同一原始用例一次计划只跑一次（视觉断言与视觉检查共享一次截图），返回 `results` 与本次分发的 `cases`；单条不写批次报告。`POST /api/regression/full` 按固定顺序跑完全部原始用例，结束时写一份批次快照（`runtime/interaction/reports/<批次 id>.json`，保留最近 20 份），中途失败也把已完成部分与未跑项一起落盘。`GET /api/regression/reports` 列清单或按 `id` 取详情，`GET /api/regression/progress` 给全量进度。批次报告按原始用例统计，页面看板按场景统计，两个分母不混。
- 场景示例图放在 `web/visual/scenes/<用例 id>.png`，由 `npm run scene:shots -- --origin <本机地址>` 生成：模板交互截 `[data-template-preview]`，组件与流程截 `[data-lab-preview]`，已存在跳过、`--force` 重截；视觉用例直接复用已批准基线，不另存。`GET /api/regression/scene?case=<用例 id>` 取图；只有示例图或已批准基线存在时场景才挂 `sceneCaseId`，视觉用例尚未批准基线时不冒充有图。示例图只作场景示意，执行截图仍由视觉产物保管。
- 新增用例的维护步骤：① 判断所属模块（模板 / 业务组件 / 页面与交互 / 用户流程）；② 判断是否已有相同场景（同一模板用例键或同一组件变体）；③ 在 `interaction/cases.ts` 或 `visual/cases.ts` 登记原始用例与输入；④ 场景映射按模块键与场景键自动归组，跨模块或改场景键时在 `scenarios.ts` 的别名表显式登记；⑤ 在 `scenarios.ts` 的文案覆盖表写用户可读的检查项标题、业务步骤与观察点（没有覆盖时用用例标题与断言文案，不生成空泛描述）；⑥ 跑 `npm run regression:audit` 与 `npm run test:regression`；⑦ 需要视觉基线时交由用户人工批准（`npm run visual:approve`），不自动批准。
- 仓库根执行 `npm run regression:audit` 检查映射（含场景映射审计：未映射、未知模块、失效引用、重复映射），`npm run test:regression` 验证规则、反例、结果映射、像素比对与报告存取。启动开发服务后运行 `npm run regression -- --origin http://127.0.0.1:5173`，按 Git 变更选择回放、交互及视觉，未知范围扩大验证。`--interaction-only` 跳过视觉批次。本地交互用固定图像代替外部图床，拦截外部回链，只检查导航目标。视觉回归独立验证真实图片和像素。`--live` 增加对应真实查询，`--full` 包含全部业务场景、视觉和付费模型流程。CLI 报告在 `runtime/interaction/report.json`，审计在 `audit.json`；页面全量报告在 `runtime/interaction/reports`。缺基线保持待批准，不自动写基线。全量报告只证明已登记范围。
- 用户级 Skill `noir-project-regression-init` 统一负责回归平台建设、验收、场景推导、用例生成、覆盖审计和回归执行。项目适配位于 `regression.profile.json` 和 `bangumi/scripts/regression.mjs`。新业务需独立更新需求、模板消费关系和流程清单，并复核审计列出的未关联结果种类。

`pricing.ts` 按每条官方 DeepSeek Flash 或 V4 Pro 消息的北京时间估算人民币，按工作日时段计算，未扣法定假日和优惠。session.ts 同时聚合实时回合、回放与会话用量。费率未知或混用其他模型时保留 Pi 美元估算，不含独立标题和追问生成。

思考强度切换仅持久化并发布状态，不再向会话追加成功通知。

## 作品填表测试

- 根命令 `npm run test:host` 包含 `bangumi/scripts/nine.test.mjs`，覆盖动画与漫画隔离、输入边界、封面限制、分页终止，不请求真实站点。
- `interaction/forms.ts` 复用隔离主页与固定搜索样本，分别检查自定义表结构、选片、PNG 尺寸、等比封面底边、留白与封面下方题目的像素，固定预设、翻页和失败恢复。规则 `forms.custom`、`forms.presets` 在回归清单登记。
- 先启动开发服务，再用 `npm run check:interaction -- --origin http://127.0.0.1:5173 local-form-custom local-form-presets` 运行两条。端口以实际启动输出为准。

交互回归通过 combobox 和 option 选择边界状态、集数、文件与倍速。原生 select 仅用于断言播放器的选项值。九宫格按 radio 切换媒介，行内编辑输入框位于 .nr-inline-edit，样本重置按“重置参数”查找。
