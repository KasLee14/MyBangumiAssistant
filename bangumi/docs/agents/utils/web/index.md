# web：浏览器服务端

> 覆盖 `bangumi/src/utils/web/` ｜ 核对 2026-12-05

## 功能介绍

宿主侧的浏览器服务：**回环 HTTP + SSE**，把同一套会话状态下发给浏览器。31 个文件（根目录 15 个、`eval/` 子目录 9 个、`visual/` 子目录 7 个），分工是死的——`server.ts` 只留连接、鉴权与帧下发；命令表、请求体解析、响应头、静态托管各自成文件。

浏览器只做两件事：提交命令（`POST /api/...`）与展示宿主下发的文本（`GET /api/events`）。**会话归属、工具执行、模型请求都在宿主**。本应用只读公开资料：不读取 Bangumi 账户私有数据，`/api/credentials` 收的是**模型提供方的 API Key**，与 Bangumi 账户无关；`/api/profile` 存的是用户自己填的公开 username，只用于第一人称查公开收藏，同样不碰登录与私有数据。

**帧只有五种**（`ServerEvent`，定义在 `packages/contract/src/protocol.ts`）：`state`（自愈通道，全量标量 + 要更新的 `items`）、`stream`（只带正文/思考增量）、`sessions`、`subscriptions`（订阅增删或刷新后的完整列表）、`fatal`。鉴权只管回环：只监听 `127.0.0.1`，启动时生成 32 字节一次性令牌，`GET /?token=…` 换 `HttpOnly; SameSite=Strict` Cookie（或 `x-bgm-token` 头），`Host` 必须是回环；端口被占用最多向后顺延 20 个（`PORT_ATTEMPTS`）。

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
| `bangumi/src/utils/web/server.ts` | 连接、鉴权、帧下发与只读 GET（`/api/state`、`/api/models`、`/api/providers`、`/api/profile`、`/api/collections`、`/api/sessions`、`/api/commands`、`/api/tools`、`/api/prompts`、`/api/events`）；`startWebTerminal` / `takeFreshItems` / `takeLiveDelta` | 改 SSE、鉴权与只读目录接口 |
| `bangumi/src/utils/web/session.ts` | **一个会话的视图状态机**：Pi 事件 → 条目；浏览器命令 → Pi 会话 API（提交、取消、换模型、思考强度、模型密钥、提供方详情、目录刷新、自定义提供方、删除自定义提供方、本人账号的读与存）。`ToolResultView.data` 承载工具结构化载荷，宿主不解释；`text` 仍是降级通道。`blank`（两侧都没有内容）是草稿会话的唯一口径，`summary()` 把它随会话列表下发。目录读取按数据来源拆成四个视图：`modelsView`（内存）、`providersView`（内存 + 一次 models.json）、`sessionsView`（扫会话目录）、`commandsView`（扩展命令与技能）——打开设置只走前两个，不再被会话扫描拖慢；`profileView` / `setProfile` / `clearProfile` 直接读写隔离目录里的账号文件，`collectionsView` 读公开动画收藏。`agent_settled` 后触发一次追问推荐，`openTurn()` 清掉旧轮次的推荐。评估脚本也在这里：`runEvalCase` 逐轮提交，每轮把步骤与指标记进 `evalProgress`，`evalProgressView()` 供弹窗轮询 | 改条目、历史重建、命令行为、追问推荐触发、评估进度、本人账号 |
| `bangumi/src/utils/web/session-manager.ts` | 多会话登记与切换：`{ runtime, web }`，同一会话复用同一运行时；新会话复用首个运行时的 `modelRuntime`；`new` 请求先复用已有草稿会话，没有才建；`models` / `providers` / `sessionList` / `commands` 四个只读视图与 `refreshCatalog`、`addCustomProvider`、`providerDetail`、`removeCustomProvider`、`collectionsView` 都转发到当前会话的 Pi 运行时 | 改开会话、切会话、只读目录、刷新模型目录、自定义提供方、本人收藏 |
| `bangumi/src/utils/web/custom-provider.ts` | 自定义提供方的配置辅助：`normalizeBaseUrl` / `normalizeModels` / `providerIdFrom`（从主机名派生 id）/ `readModelsConfig` / `writeModelsConfig`（写前留 `.bak`，坏 JSON 直接拒绝、不改原文件）/ `customProviderIds`（目录里标出哪些是自定义提供方） | 改中转站校验、id 规则或 models.json 读写法 |
| `bangumi/src/utils/web/profile.ts` | 本人账号文件 `bangumi-profile.json`（与 models.json 同目录）：`normalizeUsername` 校验字母/数字/下划线、`readProfile` 缺失或损坏按未配置处理、`writeProfile` 传 `null` 表示清除 | 改账号文件格式或校验规则 |
| `bangumi/src/utils/web/collections.ts` | **本人动画收藏读取**：`readMyCollections(agentDir)` 读本机账号的公开动画在看（`type=3`）与想看（`type=1`），按 50 条一页翻到 300 条上限并投影成 `MyCollectionsView`；同时读一次 `/v0/users/{username}` 取昵称与头像，资料失败时这两个字段为 null 且不影响收藏；未配置账号时返回空列表；每次新建 `BangumiClient` 并在 `finally` 关闭 | 改主页数据来源、条数上限或字段投影 |
| `bangumi/src/utils/web/subscriptions.ts` | **本地订阅**：读写 `<agentDir>/bgm-subscriptions.json`（`version` + `items`，上限 500），`addSubscription` 先按 bgmId 拉一次 AniBT 存快照再落盘，`refreshSubscriptions` 按上次检查时间从旧到新串行刷新前 N 条、失败保留旧快照并记 `failed`，`removeSubscription` 只删本机记录 | 改订阅文件格式、刷新策略、状态合并 |
| `bangumi/src/utils/web/api-routes.ts` | **命令表**：`GLOBAL_API_ROUTES` 11 个（`/api/session/new` / `/api/session/resume` / `/api/catalog/refresh` / `/api/catalog/custom-provider` / `/api/catalog/custom-provider/remove` / `/api/subscriptions/add` / `/api/subscriptions/remove` / `/api/subscriptions/refresh` / `/api/eval/run` / `/api/visual/run` / `/api/visual/approve`），`SESSION_API_ROUTES` 8 个（`submit` / `cancel` / `model` / `thinking` / `credentials` / `credentials/clear` / `credentials/detail` / `profile`），`GET_API_ROUTES` 覆盖只读目录与订阅列表；键取自 `@bgm/contract` 的 `API_PATHS`，与浏览器共用一份 | 加命令、改字段上限 |
| `bangumi/src/utils/web/http-input.ts` | `readJsonBody`（64 KiB 上限，超限 `req.destroy()`）、`objectValue` / `textValue` / `textList` / `booleanValue` | 改请求体解析与字段校验 |
| `bangumi/src/utils/web/http-response.ts` | `sendJson` / `sendText` / `SECURITY_HEADERS` | 改安全头 |
| `bangumi/src/utils/web/static-assets.ts` | 静态托管：MIME 白名单、路径双重校验、SPA 兜底只对无扩展名路径 | 改前端产物托管 |
| `bangumi/src/utils/web/tool-view.ts` | 工具调用 → 视图：`installToolCatalog` 注入的目录提供中文标题与摘要字段，未知工具回落「工具调用」；`contentResultOf` 把展示工具结果投影成正文内容块；`toolOutcome` 把信封内层载荷透传成 `ToolResultView.data`；失败文案先取 `details.error.message`（带 `code`），取不到时取 `content` 文本首行（clamp 200 字），最后才回落「工具执行失败。」，`details` 是空容器（`{}` / `[]`）时不再被序列化成正文 | 改过程区显示、改失败文案或展示工具投影 |
| `bangumi/src/utils/web/metrics.ts` | **轮次指标的唯一聚合处**：`unionMs` 合并重叠区间，`turnMetrics` 把一轮拆成思考 / 工具 / 模型三段互斥墙钟并算首 token 与最慢工具 | 改分段口径、加一个指标字段 |
| `bangumi/src/utils/web/eval/index.ts` | **评估器出口**：用例（`cases.ts` 18 条直调 + 8 条冒烟；`prompts.ts` 15 条组件 + 20 条需求）、断言判定（`checks.ts`）、指标预算（`budgets.ts`）、步骤投影（`steps.ts`）、回放数据（`fixtures.ts`）与执行器（`run.ts`）；`/api/eval/cases`、`/api/eval/run` 与 `/api/eval/progress` 都只走它 | 加用例、加断言类型、补回放数据、改步骤粒度 |
| `bangumi/src/utils/web/visual/` | **视觉回归**：用例（`cases.ts`，一期 15 条 SubjectList：13 条视觉/行为 + 2 条自检）、浏览器定位与代理（`browser.ts`）、PNG 编解码（`png.ts`）、YIQ 逐像素比对（`diff.ts`）、基线/产物/进度（`store.ts`）、执行器（`run.ts`）与出口（`index.ts`）。`/api/visual/cases`、`/api/visual/progress`、`/api/visual/baseline`、`/api/visual/image`、`/api/visual/run` 与 `/api/visual/approve` 都只走它 | 加组件用例、改阈值、改执行步骤、排查截图差异 |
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

- **规则**：中文标题、工具族、摘要字段与 `contentResult` / `contentKind` 来自 `installToolCatalog(catalog)` 注入的目录；`tool-view.ts` 只保留回退规格「工具调用」、`contentResultOf` 与结果裁剪。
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

- **规则**：基线落在 `web/visual/baselines/<平台>/<组件>/<用例>.png`；执行器固定有头运行，不再区分无头模式，截图按 `deviceScaleFactor: 2` 输出，详情按 CSS 尺寸显示。执行器用 `AutoProxyManager` 取系统代理交给 Playwright（它默认不读系统代理），并在截图前等全部 `<img>` 有结果；有封面没加载出来就把这次执行判成 `error`，不允许当基线。浮窗的进度查询用 `?session=1`，只返回本次进程内的结果，不读磁盘历史。
- **为什么**：视觉回归的全部价值在「同条件可复现」——让图片依赖裸网络，红灯就只是环境噪音；而封面图床在需要代理的机器上直连不通，不交代理就永远截到裂图。
- **后果**：不交代理则基线里全是裂图，看着「通过」而线上封面早坏了；跨平台混用同目录基线也会因字体差异整片变红。

## 边界

不覆盖：前端渲染与样式（`web/src/**`，前端知识库在 `web/docs/agents/`）；工具实现（[tools](../../tools/index.md)）；模型请求与运行时装配（[agent](../agent/index.md)）；启动参数与 Web 入口分派（[launcher](../launcher/index.md)）。

评估用例的执行入口还有一条不进 HTTP 的路径：`bangumi/scripts/run-eval.mjs` 直接 import `dist` 里的执行器，供 `npm run check:eval` 手动跑；它只跑带回放的 `tool` 用例。评估**不进门禁**——对话用例要模型与真实上游，只在主界面的测试台浮窗里手动触发。对话脚本单条上限 300s，避免慢上游把整轮指标判成空。

视觉回归同理：`bangumi/scripts/run-visual.mjs` 有三个子命令（`test` / `reference` / `approve`），对应根脚本 `check:visual` 与 `visual:approve`；它需要宿主已在跑（默认 `http://127.0.0.1:8787`），访问令牌用 `--token` 或 `BGM_VISUAL_TOKEN` 传。执行器固定有头运行，不再有无头模式。视觉回归也**不进门禁**。
