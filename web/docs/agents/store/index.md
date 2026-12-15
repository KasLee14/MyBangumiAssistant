# store：全局状态层

## 功能介绍

`web/src/store/` 是**跨页面共享的真相**：会话流（宿主下发的条目与标量）、目录（模型 / 历史会话 / 提供方 / 命令）、界面（弹窗、草稿、侧栏、过程展开）、主页（是否显示、在看/想看数据与本地订阅）。用**裸 redux**（不引 RTK、不挂中间件）+ `react-redux`，异步动作是闭包 `dispatch` 的普通函数。

三个切片：`stream` / `catalog` / `ui`，外加主页切片 `me`——四个。切片之外还有三件事住在这里：**事件流订阅**（`web/src/store/stream.ts`）、**帧 → action 的分派**（`web/src/store/frames.ts`）与**流式逐字摊平**（`web/src/store/pacing.ts`）。

## 索引

按功能模块分组：**装配与类型**是入口，**动作**是写入侧，**读取与订阅**是读取侧，**reducers/** 是四个切片的真相源。

### 装配与类型

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `create.ts` | store 实例：`createStore(rootReducer, …)`；首屏定死侧栏形态、读入置顶、归档与追问开关、**用本地缓存预填会话列表、本人收藏与订阅**；**置顶、归档、追问开关、会话列表与「我的 Bangumi」两处落盘订阅**（会话列表按签名去重，收藏按 `fetchedAt`、订阅按数组引用）；另把当前会话的最近一帧（条目、标量、待播正文）写进内存 `utils/transcriptCache`，供切换时先展示 | `web/src/store/create.ts` | 改首屏初值、落盘订阅或 store 实例 |
| `index.ts` | store 入口：重导出 `store`、类型、hooks、选择器、动作与订阅；页面与组件只从这里进 | `web/src/store/index.ts` | 加 / 改 store 公共面 |

### 动作（同步与异步）

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `actions.ts` | action creator 的集中出口，按会话流 / 目录 / 界面 / 主页四组排列；`AppAction` 从 `reducers` 转出 | `web/src/store/actions.ts` | 加一个同步动作 |
| `operations.ts` | 异步动作：`createActions(store)` 返回一束闭包 `dispatch` 的普通函数（提交、取消、模型、思考、凭据、会话切换、模型/提供方/会话/命令四个目录加载、目录刷新、自定义提供方、提供方详情、本人账号的读与存、**主页收藏加载与主页开关**、追问开关等）；会话切换先尝试把目标会话的缓存帧铺上、失败时把旧会话的缓存还原并把失败原因交给收尾行；发送失败时清掉乐观回显、把原文还给草稿并记 `ui.sendFailure`，网络层报错统一翻成中文；置顶 / 归档会带一条可撤销提示，撤销由 `undoNotice` 同时恢复操作前的置顶与归档顺序，不再弹新提示；`reconnect` 重建事件流；`newSession` 在当前会话已是草稿时直接返回，不重复建会话；`openSettings` 打开设置（含主屏）时先重取模型与提供方，下载屏只重取下载数据，账号屏跳过；`refreshCatalog` 先让宿主刷新模型目录再重取模型与提供方，无变化且无失败时不提示；`loadSessions` 与首屏缓存或上次结果的签名一致时不重渲染整列；`loadMyCollections` 在飞时复用同一请求，**打开主页时只在还没有数据的情况下拉一次**，之后由同步按钮显式刷新；保存或清除账号后会自动重拉；下载动作：`loadDownloads`（在飞复用）、`saveDownloadSettings`、`testDownloadConnection`、`downloadRelease`、`pauseDownload`、`resumeDownload`、`retryDownload`、`revealDownload`、`removeDownload`、`updateSubscriptionDownload`、`checkSubscriptionNow`、`loadSubscriptionOptions`、`previewSubscription`、`resolveAge`（AGE 在线播放解析）；暂停/继续的忙碌态会等到记录状态真正落地（每 500ms 刷新一次、最多 4 秒），四个动作都带 400ms 下限，按钮不会在状态变化前先变回原图标、加载图标也不会一闪而过 | `web/src/store/operations.ts` | 加一个打宿主接口的异步动作 |

### 读取与订阅

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `selectors.ts` | 状态读取入口，按会话流 / 目录 / 界面分组；含 `selectDisplayedContent`（读显示投影）、`selectPacedTail`（收尾播放）、`selectNotice`（带撤销入口的提示）、`selectSendFailure` 与 `selectSwitchFailure`（两种收尾行） | `web/src/store/selectors.ts` | 查某个字段该从哪个 selector 取 |
| `hooks.ts` | 类型化 hooks（`useAppDispatch` / `useAppSelector` / `useActions`）与两个生命周期订阅：`useCatalogSync`（**当前会话不在目录列表里**才重取会话与命令；首帧为空时立刻取，否则先等 800ms，让 SSE 的 `sessions` 帧把刚建的会话补进列表再决定；另在会话切换后单独重取一次命令）/ `useResponsiveCollapse` | `web/src/store/hooks.ts` | 在组件里读状态或派发；改目录同步、侧栏响应式收放 |
| `stream.ts` | `useStreamSubscription`：订阅宿主事件流，把每一帧交给 `frames.ts` 派发，并在 `state` / `stream` 帧上记住会话 id；`ui.streamEpoch` 变化时重建连接（断线后的「重新连接」）；不做分派或合并 | `web/src/store/stream.ts` | 改宿主事件流的订阅、重连与会话记忆 |
| `frames.ts` | `frameActions(frame)`：一帧 SSE 事件 → 要派发的 action 列表（`fatal` / `sessions` / `stream` 增量 / `state` 全量）的**唯一分派处**；纯函数，任何接入方都用同一份判断 | `web/src/store/frames.ts` | 改「帧类型 → action」的映射 |
| `pacing.ts` | `usePacing`：把突发到达的正文按**时间**摊平（常规每字素 8ms，积压越多按 `backlog / 42ms` 提高单帧预算，单帧可推进多个完整字素；流式结束后从首次结束帧起用 80ms 收尾预算收敛，截止时间只建一次；单帧 `dt` 上限 40ms；积压超过 4000 字直接补齐）；完整 `[[show:…]]` 标记按一个单位推进，未闭合前缀照常按字素推进、由 `show/pending` 在渲染层截住；用 `Intl.Segmenter` 按可见字符切分，不拆 emoji 与组合字符；切回前台时若积压过多直接补齐；纯函数 `advanceFrame` / `hasCaughtUp` / `backlogOf` 可直接测 | `web/src/store/pacing.ts` | 改逐字显示速度、积压追赶或播放节奏 |

### reducers/ —— 四个切片

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `reducers/index.ts` | `rootReducer`（手写，不用 `combineReducers`）+ `RootState` + `AppAction` + `INITIAL_ROOT_STATE` | `web/src/store/reducers/index.ts` | 改根状态形状或 action 联合 |
| `reducers/me.ts` | 主页切片：是否显示主页（`open`）、收藏拉取中（`loading`）、最近一次 `MyCollectionsView`（`view`）与失败原因（`error`）、本地订阅（`subscriptions`）与读写状态、订阅最近一次读取成功的时间（`subscriptionsAt`）、下载设置与记录（`downloads`）、下载数据加载状态、以及**按键记录的进行中动作 `busy`**（`sync` / `rule:<bgmId>` / `add:<releaseId>` / `task:<releaseId>` / `remove:<releaseId>` / `status`），同一键不会并发 | `web/src/store/reducers/me.ts` | 加 / 改主页、订阅或下载字段与加载状态 |
| `reducers/stream.ts` | 会话流切片：标量覆盖、条目合并/整体替换（全量帧按 `id + version` 去重，内容没变就沿用旧数组）、乐观回显、**回显落到正式条目的对应关系 `settledEcho`（发送序号 + 条目 id，供用户气泡接力飞行）**、连接状态 `stream.connection` 与中断说明 `stream.failure`；**显示进度与权威正文分开**：全量帧不清空正在逐字显示的正文，增量帧在没有新正文时不改写摊平目标；一次性到达的完整回答在非全量帧里被识别为「突发」，先留空再交给 `pacing` 逐字输出；`stream/restored` 用缓存帧铺底；`INITIAL_SCALARS` 是首帧到达前的占位 | `web/src/store/reducers/stream.ts` | 加 / 改会话流字段；改帧的处理语义与逐字铺底 |
| `reducers/catalog.ts` | 目录切片：模型、历史会话、提供方、能否保存凭据、**已与本地合并**的命令表；四个字段各由一个局部 action 更新（`catalog/models`、`catalog/providers`、`catalog/sessions` 与 `catalog/sessionsLoaded`、`catalog/commands`） | `web/src/store/reducers/catalog.ts` | 改目录字段或局部更新语义 |
| `reducers/ui.ts` | 界面切片：切换标记、**正在打开的会话 id**（`pendingSessionId`，侧栏据此当场高亮）、按会话 id 的草稿、设置弹窗的「目标屏 / 已渲染屏」、评估用例弹窗（`evalCaseId`）、侧栏收起、置顶、归档（归档时移出置顶，置顶时移出归档）、过程展开计数、追问开关、**带撤销动作的提示 `notice`**、发送失败 `sendFailure`、会话打开失败 `switchFailure`、事件流重建计数 `streamEpoch` | `web/src/store/reducers/ui.ts` | 改界面状态（弹窗屏、评估弹窗、按会话草稿、侧栏、置顶与归档、过程展开计数、追问开关、收尾提示与失败态） |

## 规则

- 连续切换失败时回到本轮切换前的会话。仅用新增用户条目确认发送回显，新一轮清除上一轮尾帧，最终回复修正逐字目标。尾帧播完即同步清空缓存中的播放目标，空闲时停止逐帧调度。进入主页刷新下载，写操作结束后必须读取比操作更新的快照，不能只复用操作前的轮询。

### 引用方向

**1. 组件不直接碰 store。**

- **规则**：组件用 `web/src/store` 入口的 `useAppSelector` / `useAppDispatch` / `useActions` 与 selector；不在组件里直接按文件名引 `hooks.ts` / `selectors.ts`，也不在组件里 `store.getState()` 或自建 selector 泛型。
- **为什么**：类型化 hooks 让 `RootState` / `AppDispatch` 只有一处来源；`useActions` 保证动作与当前 store 实例绑定（将来若有页面自建 store，也靠它隔离）。
- **后果**：绕过 `useActions` 拿主 store 的动作，会让页面里的按钮作用到主界面状态上。

### 单一真相源

**2. 分派在 `frames.ts`，帧语义只在 `reducers/stream.ts`。**

- **规则**：`web/src/store/frames.ts` 只做「帧 → action 列表」，`web/src/store/stream.ts` 只做订阅与转发；标量覆盖、条目合并、整体替换、增量累加全在 reducer 里。
- **为什么**：宿主可能在任何时候退回全量帧自愈，语义集中才看得出「哪些帧是权威、哪些是增量」；分派单独成纯函数后，任何接入方用的都是同一份判断。
- **后果**：把合并逻辑写进订阅回调，会与 reducer 的合并规则打架，出现条目重复或版本停滞；把分派抄到别处，两处迟早只改一处。

### 归位与命名

**3. 生命周期订阅挂在页面入口，不下沉到外壳。**

- **规则**：`useStreamSubscription` / `usePacing` / `useCatalogSync` 只在 `web/src/page/mainPage/index.tsx` 调用；`useResponsiveCollapse` 是侧栏宽度的页面级订阅，主界面与 agent 页各在自己的页入口调用一次（两页共用 `ui.collapsed`），同样不下沉到外壳或组件。
- **为什么**：它们驱动的是共享状态；外壳的任何一次重挂载都会重建事件流，那是真的重连宿主；侧栏响应式收放跟着「这一页有没有侧栏」走，两页都有侧栏，就两页各挂一次。
- **后果**：事件流反复重连、摊平计时器被重置，表现为「流式一半停住」或「连接状态闪烁」；把响应式收放下沉到外壳，重挂载时会重复添加监听。

### 副作用位置

**4. reducer 保持纯净。**

- **规则**：reducer 只改 state——不发请求、不读 `localStorage`、不 `Date.now()`。落盘只发生在 `web/src/store/create.ts` 的一处订阅里（置顶、追问开关、会话列表、本人收藏与订阅）。
- **为什么**：副作用进 reducer 后无法从 action 序列推出状态变化，纯函数保证也会失效。
- **后果**：调试与回放失真；同一 action 播两次得到不同状态。

### 失败与降级

**5. 增量帧与全量帧走不同 action，不可合并。**

- **规则**：`stream/delta`（只带正文与思考的追加部分）与 `stream/frame`（全量、自愈）分别处理。
- **为什么**：任何接不上的情况都必须能靠全量帧恢复；增量帧只负责流式期的高频通路。
- **后果**：用增量帧兜底会丢掉「文本被改写」「块数变化」这类需要整体替换的情况，屏幕停在旧正文。

### 技术边界

**6. 裸 redux：不引 RTK，也不挂中间件。**

- **规则**：新增能力用普通函数 + 普通 action；异步动作写在 `web/src/store/operations.ts` 里，形如 `createActions(store)` 返回的闭包。
- **为什么**：这个项目的异步只有「打宿主接口后派发结果」一种形状，中间件与 RTK 带来的抽象成本高于收益。
- **后果**：引入 RTK 会让 `RootState` / `AppAction` 的类型来源分叉，`web/src/store/selectors.ts` 与 `web/src/store/reducers/index.ts` 的口径同时失效。

**7. 会话切换不在目录请求上等待。**

- **规则**：`operations.ts` 的 `enterSession` 只做四件事——先派发 `sessionPending` 与 `switching`（侧栏当帧高亮）、有缓存时立刻铺上缓存帧、等 `/api/session/new` 或 `/api/session/resume` 的回帧、清标记；失败时把切换前的缓存帧还原并记 `switchFailure`，不清空原对话；不在切换路径上 `await` 目录请求，也不因为切换而重取目录。旧请求晚到的帧按 `selectionRequests` 序号丢弃；四个目录加载各自单飞，连续调用共用同一个在飞请求。
- **为什么**：`/api/sessions` 要在宿主侧重读并逐行解析全部会话 JSONL（实测 19 个会话 5 MB 时 72–91 ms，端到端 104–172 ms），而它对「切到某个会话」没有用处——侧栏高亮与「当前」都来自 `stream.sessionId`，`SessionOptionView.current` 前端没有消费者。等它只会把「开启新对话」按在灰态里几十到几百毫秒；先铺缓存则让「点过的会话」在响应回来前就能读，且不出现先清空再填充的闪白。
- **后果**：把目录请求放回切换路径，按钮会跟着切换一起变灰、一次切换还多发一次目录请求；去掉序号守卫，连续点击会被晚到的旧响应拉回上一个会话；不还原旧缓存，打开失败会把原对话换成空白或卡在目标会话的旧快照上。
