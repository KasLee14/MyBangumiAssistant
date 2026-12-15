# utils：通用工具函数层

## 功能介绍

`web/src/utils/` 是**跨页面通用**的工具层，以纯函数为主。它是唯一与宿主通信的地方（`web/src/utils/api.ts`），也承担「宿主下发的条目 → 界面结构」的派生（`web/src/utils/turns.ts` / `web/src/utils/process.ts` / `web/src/utils/turnOutcome.ts` / `web/src/utils/toolViews.ts`）、逐字切分与末字高亮的基础（`web/src/utils/graphemes.ts`）、运行期文案（`runBanner.ts` / `clock.ts`）、少量会话内瞬态（`transcriptCache.ts` / `sendOrigin.ts`）与本地持久化（`web/src/utils/pinnedStorage.ts` / `web/src/utils/suggestPref.ts` / `web/src/utils/evalStorage.ts` / `web/src/utils/meCache.ts`）。

本层可以被任何层引用（页面、组件、store），但**自己不引用** `web/src/page/` 与 `web/src/components/`——那样会形成逆向引用。

## 索引

按功能模块分组。

### 共享展示与交互工具

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `relativeTime.ts` | `relativeTimeLabel` 与 `sessionDayGroup`：会话与资源卡共用的相对时间文案、日历日分档 | `web/src/utils/relativeTime.ts` | 改时间分档或文案 |
| `meLibrary.ts` | 我的页投影：`titleOf` / `sizeLabel` / `subtitleLabel` / `episodeLabel` / `coverUrl` / `libraryTiles` / `filterReleases` / `groupByEpisode` / `pickEpisodeKey` / `sortReleasesBySize` / `matchesSubscription` / `subscriptionSummary`；正文资源卡复用其中的大小、集数与字幕文案，详情选集与体积排序复用选区保持与稳定排序投影 | `web/src/utils/meLibrary.ts` | 改海报状态行、封面尺寸、资源归组、选区回落、体积排序或订阅摘要 |
| `downloadStatus.ts` | 下载状态投影：`downloadStatusLabel` / `recordStatusLabel` / `formatPercent` / `ruleSummary` / `latestRecordFor` | `web/src/utils/downloadStatus.ts` | 改任务状态文案或进度 |
| `age/ageResolve.ts` | AGE 在线播放状态机：候选/失败/成功流转、请求序号、取消、重试与清理 | `web/src/utils/age/ageResolve.ts` | 改 AGE 匹配流程与请求竞态 |
| `age/ageTarget.ts` | `isAgeTargetUrl` 外跳校验与 `ageSearchLink` 搜索链接 | `web/src/utils/age/ageTarget.ts` | 改 AGE 外跳校验或搜索链接 |
| `age/ageOpener.ts` | `createAgeOpener`：Web 等待页与 Electron 外链守卫 | `web/src/utils/age/ageOpener.ts` | 改两端外跳行为 |

### 宿主通信

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `api.ts` | 宿主命令接口：`clientId` / `selectedSessionId` 两个请求头、`post` 帮助函数、`createSession` / `resumeSession`、`fetchModels` / `fetchProviders` / `fetchProfile` / `fetchMyCollections`、`saveProfile`、`fetchSessions` / `fetchCommands`、`refreshCatalog`、`addCustomProvider` / `removeCustomProvider`、`providerDetail`、`fetchTools`、`fetchPrompts`、`fetchEvalCases`、`fetchEvalProgress`、`runEvalCase`、`openStream`（`EventSource`，自动重连并报告连接中、在线、重连中或离线）；下载与订阅规则：`fetchDownloads`、`checkDownloadStatus`、`saveDownloadSettings`、`testDownloadConnection`、`addDownload`、`pauseDownload` / `resumeDownload` / `retryDownload` / `revealDownload` / `removeDownload`、`updateSubscriptionDownload`、`checkSubscription`、`fetchSubscriptionOptions`、`fetchResources`、`previewSubscription`、AGE 解析 `resolveAge` | `web/src/utils/api.ts` | 加 / 改宿主命令接口（提交、取消、确认、模型、思考、凭据、本人账号、本人收藏、目录、工具目录、提示词目录、评估用例与进度、下载设置、下载任务控制与订阅规则、AGE 解析）；改事件流（SSE）订阅 |

### 命令候选

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `commands.ts` | 命令候选：`mergeCommands`（只把 `CommandsView.commands` 的宿主命令转成候选）+ `matchCommands`（按前缀过滤） | `web/src/utils/commands.ts` | 改宿主命令的候选形态与过滤规则 |

### 过程与轮次派生

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `turns.ts` | `projectTurns`：把宿主下发的平铺条目投影成轮次；轮次边界来自宿主的 `kind === 'turn'` 条目，`user` 开新轮只是回退规则 | `web/src/utils/turns.ts` | 改「平铺条目 → 轮次」的投影 |
| `turnOutcome.ts` | 轮次收尾判定：`turnOutcome(turn)` 从轮次状态、工具状态、错误条目与工具结果条数推出 `open / completed / aborted / error / partial / empty`、已用时长、给用户的一句话、重试按钮文案与「只放回输入框」标记；`needsRecovery` 决定正文下方是否再出一行 | `web/src/utils/turnOutcome.ts` | 改「这一轮到底算成功、停止、部分还是空」的判定 |
| `graphemes.ts` | 可见字符切分：`firstGrapheme` / `graphemeAt` / `lastGrapheme` / `splitGraphemes`，优先 `Intl.Segmenter`，不支持时退回码点切分；逐字输出与末字高亮共用 | `web/src/utils/graphemes.ts` | 改逐字切分规则或兼容降级 |
| `process.ts` | 过程组汇总与文案：`processKind` / `isProcessRunning` / `summarizeProcess` / `liveProcessTitle` / `liveHeadTitle` / `settledProcessTitle` / `formatDuration` / `processRowKey` / `firstLine` / `turnProcessKey` | `web/src/utils/process.ts` | 改过程区的汇总、活动词、头行标题与耗时文案 |
| `toolViews.ts` | 工具行视觉判定：`toolExpandable`（只看结构化块与子调用，参数与纯文本不再参与） | `web/src/utils/toolViews.ts` | 改工具行是否可展开 |
| `runBanner.ts` | 运行中的梗文案：`RUN_BANNERS` 文案表 + `runBannerFor(startedAt)` 按秒取模选一条，同一轮内稳定 | `web/src/utils/runBanner.ts` | 改运行状态行的梗文案或轮换规则 |
| `clock.ts` | 消息时钟：`formatClock` 当日给 `HH:mm`，跨日补 `M月D日`，跨年再补年份 | `web/src/utils/clock.ts` | 改轮尾时刻的格式 |

### 会话内瞬态

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `transcriptCache.ts` | 会话正文的内存缓存：`TranscriptSnapshot` 存实例 id、版本、全部条目、标量与待播 / 已播正文；`readTranscript` / `writeTranscript` 按会话 id 存取，最多 24 个、读一次就把该会话挪到最近使用，`clearTranscripts` 清空；不落盘，刷新即失效 | `web/src/utils/transcriptCache.ts` | 改切换会话时先展示的缓存内容或缓存容量 |
| `sendOrigin.ts` | 发送起点：`rememberSendOrigin` 记下会话、正文与屏幕坐标（输入框首行或追问胶囊）并返回本次唯一序号，`peekSendOrigin` 只读匹配项、`takeSendOrigin` 按序号取出即清，`dropSendOrigin` 失败时按序号丢弃；超过 3 秒未用的起点作废；用户气泡按序号接力做「从输入处飞到终点」 | `web/src/utils/sendOrigin.ts` | 改发送位移的起点、序号或匹配规则 |

### 本地持久化

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `idListStorage.ts` | 字符串 id 列表的通用 `localStorage` 读写：`loadIdList(key)` 坏数据按空数组、`saveIdList(key, ids)` 失败不抛；置顶与归档共用这一份容错 | `web/src/utils/idListStorage.ts` | 改 id 列表的解析或写入容错 |
| `pinnedStorage.ts` | 置顶会话的 `localStorage` 读写（`STORAGE_KEY = 'bgm-assistant.pinned-sessions'`），转发 `idListStorage` | `web/src/utils/pinnedStorage.ts` | 改置顶会话的本地读写 |
| `archiveStorage.ts` | 归档会话的 `localStorage` 读写（`STORAGE_KEY = 'bgm-assistant.archived-sessions'`），转发 `idListStorage` | `web/src/utils/archiveStorage.ts` | 改归档会话的本地读写 |
| `suggestPref.ts` | 追问开关的 `localStorage` 读写（`STORAGE_KEY = 'bgm-assistant.suggest-followups'`，存 `on` / `off`），缺省为开 | `web/src/utils/suggestPref.ts` | 改「回答后推荐追问」开关的本地读写 |
| `sessionCache.ts` | 侧栏会话列表的 `localStorage` 缓存（`STORAGE_KEY = 'bgm-assistant.sessions.v1'`）：只存 `id` / `path` / `name` / `modified` / `messageCount`，带结构版本、7 天时效与 300 条上限；`sessionsSignature` 给出差异签名 | `web/src/utils/sessionCache.ts` | 改首屏列表缓存或差异比较 |
| `meCache.ts` | 「我的 Bangumi」的 `localStorage` 缓存：收藏视图与订阅列表各一份（键 `bgm-assistant.me-collections.v1` / `bgm-assistant.me-subscriptions.v1`），带结构版本、7 天时效与结构校验；`clearMeCache` 在切换/清除账号时清空 | `web/src/utils/meCache.ts` | 改主页首屏缓存或切账号失效 |
| `dockGeometry.ts` | 浮标几何：`clampDock`（钳在视口内）、`snapDock`（松手贴最近一侧）、`defaultDock`（右下默认位）、`panelPoint`（面板摆浮标另一侧）、`viewSize` 与尺寸常量 | `web/src/utils/dockGeometry.ts` | 改拖动、吸附、面板定位 |
| `dockStorage.ts` | 浮标位置读写：`readDockPoint(key)` / `writeDockPoint(key, point)`，解析失败回落 `null` | `web/src/utils/dockStorage.ts` | 改位置存储容错或键策略 |
| `evalStorage.ts` | 测试台浮标的位置键封装：转发共享 `web/src/utils/dockStorage.ts`，固定键 `bgm-assistant.eval-dock`；面板开合不落盘，每次加载都收起 | `web/src/utils/evalStorage.ts` | 改测试台浮标的位置记忆 |

## 规则

### 引用方向

**1. 纯函数优先，不引业务组件。**

- **规则**：本层函数尽量无状态、无 React 依赖；不 `import` `web/src/page/` 或 `web/src/components/`。
- **为什么**：这一层是单向链上被所有层引用的位置，一旦反向引用立刻成环。
- **后果**：`utils → components` 的引用会与 `components → utils` 组成环，构建与推理都会变脆。

### 单一真相源

**2. 不维护宿主命令的副本。**

- **规则**：命令候选**全部**来自 `CommandsView.commands`（`GET /api/commands`），由 `mergeCommands` 转换、同名去重；前端不再保留本地命令表，`/` 开头的输入一律交给宿主。
- **为什么**：命令的名字、说明与可用性由宿主决定，前端复制一份必然滞后。
- **后果**：补全列表出现宿主已经不认的命令，用户点下去没有反应。

### 模块边界

**3. 文案分工：宿主给文案与载荷，前端只决定怎么画。**

- **规则**：工具标题、参数摘要、结果文本、错误文本都由宿主下发；前端只做形态判定与状态记号。唯一例外是 `web/src/utils/process.ts` 里的**进行中活动词**（「正在搜索」这类随每帧变化的高频文案，见该文件注释）。
- **为什么**：只有前端才知道这一刻怎么画；也只有宿主才知道业务语义与脱敏边界。
- **后果**：把业务文案搬进前端会造出第二份口径，宿主改了用户看不到变化。

### 副作用位置

**4. 浏览器出网只走 `api.ts`。**

- **规则**：所有 `fetch` 与 `EventSource` 都写在 `web/src/utils/api.ts` 里，组件、store、页面不各自发请求。
- **为什么**：身份头（`x-bgm-client` / `x-bgm-session`）与错误信封（非 2xx 时取 `ApiErrorView.message`）只在这一处维护。
- **后果**：绕过它会丢掉身份头，宿主按空 `clientId` / 旧 `sessionId` 处理，症状是「命令发给了别的会话」。

**5. 本地持久化只走 `utils/*Storage.ts`。**

- **规则**：组件与 reducer 都不碰 `localStorage`；读写集中在 `idListStorage.ts`（置顶与归档的薄包装 `pinnedStorage.ts` / `archiveStorage.ts`）、`suggestPref.ts` / `sessionCache.ts` / `meCache.ts`，落盘由 `web/src/store/create.ts` 的订阅触发。
- **为什么**：`localStorage` 在隐私模式下会直接抛异常，容错逻辑只写一遍。
- **后果**：分散读写会让首屏在隐私模式下崩溃，或让 reducer 变成有副作用的函数。
