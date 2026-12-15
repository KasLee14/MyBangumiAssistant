# components：跨页面共享组件层

## 功能介绍

`web/src/components/` 是**跨页面共享**的组件层：助手正文、会话与过程区、工具结果视图与动效封装。判据是「被两个及以上页面消费」——只被一个页面消费的组件在 `web/src/page/<页面>/components/`，不在这里。

本层分十块：`web/src/components/content/`（正文文本与渲染兜底）、`web/src/components/conversation/`（会话、轮次、过程区）、`web/src/components/views/`（工具结果视图）、`web/src/components/poster/`（封面渲染，工具结果视图与我的页共用）、`web/src/components/motion/`（动效封装）、`web/src/components/branchMenu/`（树形导航，agent 页与测试台共用）、`web/src/components/hoverCard/`（悬停浮窗，轮次导航使用）、`web/src/components/icons/`（共享图标，主界面、资源卡与 agent 页共用）、`web/src/components/segment/`（橡皮分段，agent 页与 test 页共用）、`web/src/components/me/`（AGE 区域，我的页与正文资源卡共用）。浮标几何与位置存储已迁到 `web/src/utils/dockGeometry.ts` / `dockStorage.ts`，浮层样式在 `web/src/styles/dock.css`，本层不再有 `dock/`。

`web/src/components/onDemand.tsx` 为首屏外组件合并加载请求，只缓存模块。打开时加载，成功立即挂载，失败显示重试。会话区用 useView 等待 Turn 就绪后再启用跟随，避免历史消息从顶部滚入。

## 索引

按功能模块分组。只被一个页面消费的组件不在这里，见该页的 `components.md`。

### content/ —— 正文与兜底

11 种展示卡片与它们的注册表已经整体退场：工具结果不再进落盘正文，改由 `views/` 按 `data.kind` 渲染。正文侧只剩文本块一条路径；展示块是渲染期按正文标记切出来的，不写进条目。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.ts` | 内容渲染入口：向正文与视图交付 `ContentBlock`、`MessageBlocks`、`Markdown`、`ContentErrorBoundary` 与图片地址校验 `readImage`；外部只从这里进 | `web/src/components/content/index.ts` | 加 / 改正文渲染的公共面 |
| `ContentBlock.tsx` | 单块分发：文本块交给 `Markdown`；历史遗留的卡片块 `console.warn` 一次后跳过，不占位、不报错 | `web/src/components/content/ContentBlock.tsx` | 改助手正文单个块的渲染出口 |
| `MessageBlocks.tsx` | 块序列渲染：文本块交给 `ContentBlock`，非文本块跳过；带块级 `memo` 比较以压住重渲染。现在只服务过程区里工具结果的 `blocks`，助手正文由 `conversation/AssistantBody.tsx` 自己排版 | `web/src/components/content/MessageBlocks.tsx` | 改过程区结果块的渲染与重渲染规则 |
| `markdown.tsx` | 手写 Markdown 子集渲染：粗体、行内码、链接、表格、分隔线、列表；同类列表跨空行合并，展示段后的有序列表以首项数字设置 ol 的 start（见 conversation/AssistantBody.test.tsx）；`streaming` 为真时先裁掉尾部未闭合的 `**` / 反引号 / `[` 与只有行首标记的末行，避免逐字期先看到控制符 | `web/src/components/content/markdown.tsx` | 改助手正文里的 Markdown 渲染或流式尾处理 |
| `ContentRaw.tsx` | 「视图渲染失败」的出口：一句说明 + 折叠的原始 JSON | `web/src/components/content/ContentRaw.tsx` | 改原始数据兜底块 |
| `ContentErrorBoundary.tsx` | 最后一道兜底：catch 视图渲染期抛错，回落成 `ContentRaw`；载荷引用变化即重试 | `web/src/components/content/ContentErrorBoundary.tsx` | 改「字段判定漏了」时的兜底行为 |
| `payload.ts` | 图片地址校验 `readImage`（Bangumi 图片域名白名单，统一给 `Poster` 用）与一次读取的上下文 `Reading`；**不含任何 kind 知识** | `web/src/components/content/payload.ts` | 改图片白名单 |

### views/ —— 工具结果视图

宿主只下发结构化结果（`ToolResultView.data`）。**结果不自动渲染：模型在正文里独占一行写 `[[show:意图|key=value&key=value]]`，前端按意图从会话数据池取数、合成该意图对应的结果载荷、渲染在标记位置；未引用的结果只在过程区展开可见。** 标记的解析、取数与裁重分别在三层：`show/parse.ts` 校验意图与参数，`show/resolve.ts` 取数，`show/consume.ts` 裁掉与已展示内容重复的名单行。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.ts` | 视图入口：交付 `ToolResultView`、数据池、预览与正文标记解析；渲染从这里进。空会话的 Stage 只从 `views/pool.ts` 引入数据池，避免加载整套视图。`template-cards/`、`parts/` 与 `registry` 不再被外部按文件名引用 | `web/src/components/views/index.ts` | 加 / 改视图公共面 |
| `registry.tsx` | `TOOL_VIEWS`：kind → 业务组件；18 种结果各挂一个业务组件，漏一个 `tsc` 就报 | `web/src/components/views/registry.tsx` | 加 / 改「某种结果用哪个业务组件」 |
| `preview/index.tsx` | 共享预览：`PreviewView` 描述 18 种结果，`PREVIEW_VIEWS` 带示例载荷，`PreviewStage` 把载荷装配成 `ToolItemView` 交给容器；组件工作台与 Agent 配置页共用 | `web/src/components/views/preview/index.tsx` | 改示例载荷、预览装配或共用种类表 |
| `preview/samples/*.json` | 18 份真实载荷快照（组件工作台与配置页共用） | `web/src/components/views/preview/samples/` | 改示例数据 |
| `preview/templates.tsx` | 模板工作台登记：`TemplatePreview`、`TEMPLATE_PREVIEWS` 与 `TemplateStage`，负责 12 个模板的示例与渲染入口；通过 `views/index.ts` 暴露给测试页 | `web/src/components/views/preview/templates.tsx` | 加 / 改模板工作台的模板表、示例或渲染入口 |
| `preview/template-samples.ts` | 12 份模板示例 props（按各模板 props 类型注解） | `web/src/components/views/preview/template-samples.ts` | 改模板示例参数 |
| `preview/template-cases.ts` | 模板视觉用例表：按模板 id 给参数变体、标题与说明，`TemplateCase` 与 `TEMPLATE_CASES` 是模板层唯一的用例数据；执行器按 `template-<模板 id>@<key>` 认领 | `web/src/components/views/preview/template-cases.ts` | 加 / 改模板用例参数 |
| `pool.ts` | 会话数据池：`buildPool` 把条目里的工具结果索引成实体池（同 id 按非空字段合并；`subjectQueries` 记作品来源搜索词，来源映射记来源作品或来源人物；同季度放送表按星期合并，补查单日不覆盖其他日期，同总量优先保留完整页，季度变化重建；放送表里的作品也按摘要进作品池），出口调 `auditPool` 校验引用完整性并告警一次，`emptyPool` 是空池，`ViewPool` 是池形状，`toolNameForKind` 按 `RESULT_SPECS[kind].tool` 反查工具名。来源映射里 `staffSubjects`、`characterSubjects`、`characterPersons`、`episodeSubjects` 分别记源作品或源人物 | `web/src/components/views/pool.ts` | 加 / 改池字段、合并规则或来源映射 |
| `show/parse.ts` | 展示标记解析：`splitShowLine` 认整行与行内标记（意图 + `key=value` 参数，允许列表前缀），按 `@bgm/contract` 的 `SHOW_SPECS` 校验意图与参数白名单，非法标记整段丢弃并告警一次；**成对反引号（行内代码）里的示例标记不参与解析**，按普通文本保留 | `web/src/components/views/show/parse.ts` | 改标记语法、参数校验或降级 |
| `show/pending.ts` | 流式结尾的疑似标记：`maskPendingShow` 把结尾的 `[`、`[[`、`[[s`…`[[show:` 到未闭合的参数整体截住，按已确认的意图给出等待文案（否则 `•••`）；代码围栏与行内代码内不截；流式结束后丢掉半截 `[[show:` 协议残片；`showHintLabel` 是意图文案的唯一来源 | `web/src/components/views/show/pending.ts` | 改等待提示、前缀判定或代码边界 |
| `show/resolve.ts` | 按意图从池取数：`resolveShow` 返回 `{ kind, payload, dropped? }` 或 `{ missing }`（缺什么数据），`dropped` 是标记里请求了但没取到的条数；`comments`、`collections` 与 `releases` 都能按标记里的 `ids` 挑（`comments` 最多 3 条，`releases` 用 `releaseId` 精确引用本次筛选）；`entities` 与 `ranked` 在作品同源时把来源搜索词带进载荷，供卡底回链使用；作品默认保留标记里的 ID 顺序，显式传 basis 才重排；`entityNamesOf` 收集载荷里的实体名（`name` / `nameCn` / `nickname`），供裁重使用；合成载荷按 `ToolResultOf<kind>` 标注，分页用契约的 `syntheticPage` 重建（`total` 只表示这批成员数，不代表上游总数） | `web/src/components/views/show/resolve.ts` | 加 / 改某个意图的取数与合成载荷 |
| `show/consume.ts` | 正文裁重：`pruneRepeatedLines` 把只由「已展示实体名 + 评分/排名/声优/日期等字段」构成的名单行整行删除，带判断词（是/最/比/因为…）的行保留；没有开关，默认裁剪 | `web/src/components/views/show/consume.ts` | 改重复名单行的判定 |
| `ToolResultView.tsx` | 容器：失败显示「工具中文名 + 调用失败：原因」、空结果给场景化提示、未登记的种类回落 `<pre class="toolText">` 并告警一次、其余交给视图并套错误边界；成功路径的 `.viewBlock` 挂 `.appCard`，正文、过程区、实验室、agent 页四个入口共用同一张展示卡 | `web/src/components/views/ToolResultView.tsx` | 改工具结果的四类状态与回落 |
| `format/index.ts` | 文本化：评分、计数（原样数字，不折「万」）、日期、相对时间、职业/性别/状态/章节类型与总数口径（只转文本，缺失一律 `null`） | `web/src/components/views/format/index.ts` | 改评分/时间/枚举的展示口径 |
| `parts/Card.tsx` | 卡片骨架与卡片网格：`Card` 统一 `vCard` 结构（封面叠层、名称、副行、事实插槽、补充行），`CardGrid` 出四列 `.vGrid`；作品卡片模板用 | `web/src/components/views/parts/Card.tsx` | 改卡片结构、封面叠层或卡片共用面 |
| `parts/Tile.tsx` | 头像砖与砖网格：`Tile` 统一竖版 2:3 封面（`cover` 顶部对齐）、名称与副行，`TileGrid` 出六列 `.vTileGrid`（窄屏四列）；头像砖模板用 | `web/src/components/views/parts/Tile.tsx` | 改头像砖结构、列数或封面裁切 |
| `parts/Badges.tsx` | 类型标签（完整文案，按作品类型配色）、类型文本、排名标签 `Rank N`、评分数字与评分条、五星评分 | `web/src/components/views/parts/Badges.tsx` | 改角标、评分、排名或五星的形态 |
| `parts/TextLink.tsx` | 资料值里的裸地址切成文本与外链片段，`资料` 与 `简介` 共用 | `web/src/components/views/parts/TextLink.tsx` | 改资料里地址的识别与渲染 |
| `parts/KvRows.tsx` | 资料行：把资料键与原始值渲染成键值表，裸地址成链；详情面板与档案共用 | `web/src/components/views/parts/KvRows.tsx` | 改资料值的渲染 |
| `parts/Meta.tsx` | 排版零件：`MetaRow` / `Section` / `Kv` / `Bar` / `Group` / `Empty` | `web/src/components/views/parts/Meta.tsx` | 改元信息行、区块、键值表、条形、分组与空态 |
| `parts/SiteLink.tsx` | 底部唯一外链：按 `data.kind` 取 `@bgm/contract` 的 `RESULT_SPECS.site` 模板渲染（作品 / 人物 / 角色列表有来源搜索词时跳对应搜索页）；契约没有可用模板时退回条目自身 `url`。`ViewFooter` 是模板页脚入参，`SiteFooter` 没传就不渲染 | `web/src/components/views/parts/SiteLink.tsx` | 改「在 Bangumi 打开」的地址规则或模板页脚 |

#### 模板层与业务层

**模板组件只认形态，业务组件只认结果种类。** 模板目录 `template-cards/<模板>/` 自包含：模板入口、类型、形态零件，以及使用它的业务组件（`cards/`）。业务组件只把一种载荷投影成模板参数（字段投影、分组键、排序、切片、文案），不传 JSX、不传渲染函数；模板负责结构、排版与降级，不认结果种类。路由表仍是 `kind → 业务组件` 的单层表，18 种结果各一个业务组件。

| 模板（目录） | 业务组件 | 覆盖结果 | 定稿形态 |
|---|---|---|---|
| 作品卡片（`subject-cards/`） | `SubjectSearch` · `SubjectBrowse` · `SubjectRelations` · `PersonSubjects` | 作品搜索 · 分类浏览 · 关联作品 · 参与作品 | 不超过 4 条出四列卡片墙（`.vGrid`），超过出清单行（`.vRowCards`）；评分胶囊叠封面右上、排名角标叠左下，卡下只留名称与中文名；四个业务文件共用 `cards/items.ts` 的投影与排布选择 |
| 头像砖（`tiles/`） | `PersonSearch` · `CharacterSearch` | 人物搜索 · 角色搜索 | 六列竖版 2:3 头像砖，副行为职业或类型 |
| 角色分组（`character-groups/`） | `SubjectCharacters` · `PersonCharacters` | 角色与声优 · 配音角色 | 按定位分组，组序主角 → 配角 → 闲角 → 其他；主角出立绘卡，配音角色其余出名单行，作品角色的闲角与「其他」出胶囊；名单行的立绘另包 `.vMediaLink` |
| 名单分组（`staff-groups/`） | `SubjectPersons` | 制作人员 | 按职位分组的人名行，人名用「、」连接，集数补「全 N 话」，组按人数降序 |
| 章节格（`episode-grid/`） | `Episodes` | 章节列表 | 按类型分组，组头带「N 集」，方格内是编号加标题 |
| 放送表（`airing/`） | `Calendar` | 每日放送 | 七列周历每列取前三，单日聚焦时整日铺开；封面取 `c` 档、评分做右下角胶囊、标题中文优先 |
| 收藏行（`collection-rows/`） | `UserCollections` | 公开收藏 | 一行一部：封面 + 标题与中文名 + 五星/状态/相对时间 + 短评引语 |
| 资源卡（`release-rows/`） | `Releases` | AniBT 资源 | 通栏白卡：头部番名/集数与在线播放、订阅；每行字幕组 + 分辨率/语言标签 + 格式/大小/相对时间，右侧复制磁力与下载/任务按钮；默认收起到两个版本，底部「AniBT · N 个版本」与展开其他版本；旧来源载荷只提示重查 |
| 评论卡（`comment-cards/`） | `SubjectComments` | 作品评论 | 头像行 + 状态/五星/评分 + 三行折叠正文，截断时提示原文字数 |
| 详情面板（`subject-detail/`） | `SubjectDetail` | 作品详情 | 主栏头部（评分 + 五星 + 人数·Rank）+ 简介 + 评分分布；侧栏资料与收藏构成 |
| 档案（`dossier/`） | `PersonDetail` · `CharacterDetail` | 人物详情 · 角色详情 | 左相框 + 右栏：标题旁收藏数、事实行、资料行、简介 |
| 单集摘要（`episode-summary/`） | `EpisodeDetail` | 单集详情 | 一行集号、标题与元信息，简介作正文 |

**模板边界**：模板不认 `kind`、不读 store、不引业务组件；模板之间不互引；视觉零件（`parts/`）只给模板与容器用，业务组件不引；`format/` 是文本转换的叶子，业务与模板都能用。模板工作台的示例参数放在 `preview/template-samples.ts`，由 `preview/templates.tsx` 登记；这是模板层唯一对外的工作台数据。新增一种结果先找现有形态复用，只有出现新形态才建模板目录；新增形态只动该模板目录与它的业务组件，不碰别的模板。

#### 实体池的入池口径

池里只有三张「实体表」——`subjects`、`persons`、`characters`——会被别的结果顺手引用，所以它们必须**任何结果里出现就入池**，判据只有两个：有 `id`，有非空 `name`。其余池都是单源单用，不按这条走。

| 结果 | 顺带入池的实体 |
|---|---|
| `subject_search`、`subject_browse`、`subject_relations`、`person_subjects`、`calendar` | 作品（本身） |
| `subject_details`、`person_details`、`character_details` | 详情内层那个实体 |
| `user_collections` | 每条 `subject`（只有 `id` 与 `url` 的残片没有 `name`，不入） |
| `subject_characters` | 角色（本身）与每个 `actors`（人物，`CharacterActor` 就是 `PersonSummary`） |
| `person_characters` | `character`（角色）与 `subject`（作品，残片也入） |
| `subject_persons` | 人物（本身） |
| `person_search`、`character_search` | 人物 / 角色（本身） |
| `subject_comments` | **不入**：`author` 不是 `PersonSummary` 形状 |
| `releases` | 不写入三张实体表；按 `bgmId` 在 `pool.releases` 保留每次查询结果，供正文按 `releaseId` 引用 |

`buildPool` 出口调 `auditPool`：收藏、声优作品、作品角色里的引用查不到目标实体时告警一次（`[pool] 引用断链…`）。这是「新增结果种类忘了写池」的红灯，也是写 `Writer` 时最容易漏的一步。



### poster/ —— 封面

`web/src/components/poster/` 放跨页面复用的封面渲染：工具结果视图与我的页海报墙共用。入口 `index.ts` 只导出 `Poster` 与它的形状类型。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Poster.tsx` | 封面：默认原生懒加载，eager 用于海报墙首批图片；八种形状（列表 `thumb`/`rectSm`/`rectMd`/`charRect`/`portrait`，详情 `cover`，立绘 `figure`，档案相框 `frame`），`align="top"` 时裁切对齐顶部；加载中转圈、无图出「无图片」、失败出「加载失败」 | `web/src/components/poster/Poster.tsx` | 改封面形状、裁切对齐或加载/兜底状态 |
| `index.ts` | 入口：`Poster`、`PosterProps`、`PosterShape` | `web/src/components/poster/index.ts` | 跨页面引用封面 |

### conversation/ —— 会话、轮次与过程区

分三组：**会话容器**（滚动与轮次导航）、**轮次与流式**（一个轮次怎么拼、流式期画什么）、**过程区**（思考与工具行）。

#### 会话容器

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.ts` | 会话展示入口：交付 `Stage`、`UserBubble` 与 `RecoveryRow`；外部只从这里进 | `web/src/components/conversation/index.ts` | 加 / 改会话公共面 |
| `Stage.tsx` | 会话容器：首轮输入框或示例获得焦点、按下时预取 Turn，已有轮次直接按需加载，等待时显示会话骨架。滚动跟随（`useConversationFollow` 的阻尼 rAF，不再每帧 `scrollTo`）、轮次高亮与导航（按单列 DOM 顶边二分定位 30% 高度处的分界，再取分界前最大轮次号）；用户上滚即暂停跟随并浮出「回到最新」；`loading` 只在首帧未到且没有内容时出骨架，`switching` 只延迟淡入一层遮罩、不清空已有正文；内容流按 `sessionId` 作 key，新会话轻微淡入；首屏只挂最近 8 轮，更早的由顶部按钮按需补；轮次导航点悬停时由 `HoverCard` 在其左侧弹出「第 N 轮 + 该轮用户消息」；`recovery` 槽位承载发送失败与会话打开失败的收尾行；`onRetry` / `onEdit` 透传给轮次 | `web/src/components/conversation/Stage.tsx` | 改会话滚动跟随、切换过渡、轮次高亮与导航、首屏窗口大小或失败槽位 |
| `useConversationFollow.ts` | 跟随滚动：`ResizeObserver` 观察内容与容器，rAF 里用阻尼弹簧逼近底部；`wheel` 向上、键盘翻页、拖滚动条与触摸拖动都判定为用户接管并暂停；回到底部、点「回到最新」或新增用户消息时恢复；写滚动位置后记下实际值，用来区分程序滚动与用户滚动；减少动效时直接贴底 | `web/src/components/conversation/useConversationFollow.ts` | 改贴底手感、暂停/恢复跟随的判定或滚动性能 |

#### 轮次与流式

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Turn.tsx` | 一个轮次：用户气泡 → 头行 → 过程行 → 正文（正文内按展示标记穿插展示块，只自动织入失败结果）→ 流式正文 → 运行状态行 / 收尾提示 / 轮尾。`running` 只表示宿主仍在跑（决定 `RunStatus` 与「正在处理」），`pacedTail` 只表示正文还在逐字收尾；两者都在时仍按运行中呈现。收尾判定来自 `turnOutcome`：错误行、停止提示会被收尾提示取代，正文已有解释时不再重复渲染失败的原始工具结果；`pacedTail` 期间先不挂轮尾，等正文播完再出复制、用量与追问；`sendId` 只传给本轮用户气泡，让正式节点接过同一次发送的飞行 | `web/src/components/conversation/Turn.tsx` | 改一个轮次的结构、收尾状态或失败结果的去重 |
| `ToolResultCard.tsx` | 单条工具结果卡：现在只承载正文里自动织入的失败结果（成功结果改由正文标记渲染），把一条工具交给 `ToolResultView` | `web/src/components/conversation/ToolResultCard.tsx` | 改失败结果的卡与位置 |
| `LiveBody.tsx` | 流式正文：沿用 `.assistantBody` 的外观渲染 `AssistantBody`（`streaming` 打开尾部裁切），末尾挂光标（光标由 CSS 画在最后一个块上，不再单独占行），并用 `useFreshGlyph` 把刚出现的字标成浅一档 | `web/src/components/conversation/LiveBody.tsx` | 改流式正文的外观、光标位置或末字高亮 |
| `AssistantBody.tsx` | 助手正文：块序列渲染——先按行切文本段与展示段（代码围栏内不解析），再按意图取数并收集载荷里的实体名，最后裁掉重复名单行；流式期把结尾疑似展示标记从前缀处截掉并按意图出轻量等待提示（`•••` 或「正在整理作品…」），完整标记到达后交给解析；标记已完整但数据未到且仍在流式时保留轻提示，流式结束才落到缺数据说明；全缺时出一句「这轮没有取到 X，暂时无法展开。」并告警一次，只缺一部分时渲染命中的几条、下方补一句「其中 N 项没有取到。」，同一轮重复标记显示「同上」（取不到数的块不参与该判定）；解析失败按普通文本显示，原始标记只留在 `title` 与控制台 | `web/src/components/conversation/AssistantBody.tsx` | 改正文里的标记解析、取数、降级或裁重 |
| `RunStatus.tsx` | 运行状态行：`梗......用时 N 秒`，每秒刷新；梗由 `runBanner` 按起始时刻取，上方分隔线由调用方决定 | `web/src/components/conversation/RunStatus.tsx` | 改运行中的状态行文案、计时节奏或分隔线 |
| `MessageParts.tsx` | 原子行：`UserBubble` / `NoticeRow` / `ErrorRow` / `SessionBanner`，全部 props 驱动 + `memo`；`UserBubble` 带本次发送序号时调用 `sendFlight`：先取出匹配的起点，从输入框或追问胶囊的位置起飞；正式气泡挂载后由同一序号接管目标，气泡自身在飞行期隐藏，结束后还原 | `web/src/components/conversation/MessageParts.tsx` | 改用户气泡（含发送位移）、提示行、错误行、会话头 |
| `sendFlight.ts` | 发送飞行：用挂在 `body` 的固定视觉副本（`.sendGhost`）从起点直线飞向正式气泡，逐帧按目标真实矩形重新计算位置，290ms、`smoothstep`、0.94→1 与 0.84→1，背景从白过渡到气泡底色；按发送序号绑定目标，正式气泡接管时只换目标不重播；单帧时间片上限 48ms，避免长帧把动画一次推完；结束移除副本并还原正式气泡 | `web/src/components/conversation/sendFlight.ts` | 改发送位移的时长、轨迹、交接或清理 |
| `TurnActions.tsx` | 轮尾操作行：复制（1 秒后换勾）、本轮用量、结束时刻，图标左对齐；`suggestions` 非空时在下方多一行追问胶囊，点击时先记下按钮位置、再把整组高度与透明度收到 0 并立即发送，本地 `picked` 防连点 | `web/src/components/conversation/TurnActions.tsx` | 改轮尾「复制回答」、用量入口、时刻或追问胶囊 |
| `RecoveryRow.tsx` | 收尾提示行：一句中性说明 + 可选的重试按钮；`tone="error"` 时左侧出低饱和红色圆环感叹号，无红底大框；按钮带 14px 刷新图标，禁用时只降透明度 | `web/src/components/conversation/RecoveryRow.tsx` | 改错误 / 停止 / 部分结果 / 空结果的收尾行形态 |
| `TurnUsage.tsx` | 本轮用量：胶囊（数据库图标 + `用量 57.8k tok`）与明细浮层（缓存命中 / 未缓存输入 / 缓存读取 / 缓存写入 / 输出，模型请求 / 工具调用 / 主对话预估费用，官方 DeepSeek 优先显示人民币） | `web/src/components/conversation/TurnUsage.tsx` | 改用量胶囊或浮层的字段与排版 |
| `ActionIcons.tsx` | 轮尾与用量图标：复制、完成、用量三枚描边图标 | `web/src/components/conversation/ActionIcons.tsx` | 改轮尾图标形状或尺寸 |

#### 过程区

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `ProcessGroup.tsx` | 过程区：轮首头行（运行「正在…」/ 落定「已完成，用时」/ 失败「处理过程」）+ 过程行列表；无过程项时头行不可点、不画箭头；一级折叠，`hidden="until-found"`，默认收起；行高用网格行过渡，运行中不展开时整行收起、由输入框上方的过程胶囊承担进度；流式思考以合成行挂在列表末尾 | `web/src/components/conversation/ProcessGroup.tsx` | 改过程区头行文案、折叠与耗时 |
| `ProcessRows.tsx` | 过程区原子行：思考行与工具行；工具行的展开体有 `result.data` 时渲染完整视图（未引用结果的兜底入口），否则渲染结构化块与子调用，`useUntilFound` 维护 `hidden="until-found"` | `web/src/components/conversation/ProcessRows.tsx` | 改工具行 / 思考行的行内形态与展开体 |
| `ProcessIcons.tsx` | 过程区图标：14px 自绘 SVG，按工具族区分（与侧栏图标不是一套） | `web/src/components/conversation/ProcessIcons.tsx` | 改过程区图标 |

### motion/ —— 动效封装

`web/src/components/motion/` 放跨页面复用的动效件；只被主界面消费的动效在 `web/src/page/mainPage/components/` 里。全部由 CSS 与原生 API 实现，不引第三方动画库，节奏统一取 `constants/motion.ts` 与 `--app-dur-*` / `--app-ease-*`。入口 `index.ts` 只导出被跨目录使用的 `BlockReveal` 与 `useFreshGlyph`，外部按目录引用，不写内部文件名。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.ts` | 入口：`BlockReveal`、`useFreshGlyph` | `web/src/components/motion/index.ts` | 跨目录引用动效 |
| `BlockReveal.tsx` | 内容块进入滚动视口时淡入上移，只播一次 | `web/src/components/motion/BlockReveal.tsx` | 改内容块入场（现用于 `MessageBlocks`，流式期不挂） |
| `useFreshGlyph.ts` | 末字高亮：每次正文增长后找最后一个文本节点的最后一个字素，登记成 `::highlight(freshGlyph)`；减少动效或浏览器不支持时跳过，流式结束即删除 | `web/src/components/motion/useFreshGlyph.ts` | 改刚出现的字的颜色过渡或兼容降级 |
| `StatNumber.tsx` | 统计主数字逐位滚动到目标值；卡片退场后暂无消费方，保留为通用动效件 | `web/src/components/motion/StatNumber.tsx` | 改主数字滚动 |
| `CalloutAura.tsx` | 提示卡背后的两条反向流光，纯装饰；同上暂无消费方 | `web/src/components/motion/CalloutAura.tsx` | 改提示卡外观 |
| `HoverSheen.tsx` | 悬停掠光，移开不扫回；同上暂无消费方 | `web/src/components/motion/HoverSheen.tsx` | 改标签云式的悬停反馈 |

### branchMenu/ —— 树形导航

`web/src/components/branchMenu/` 是**分支菜单**：左侧主干 + 每行一条分支线，当前项沿分支描边高亮。原本只服务 agent 配置页，测试台的用例菜单也要用它，因此提到共享层；样式从 `agent.css` 拆出成独立文件。

选中项**只高亮文字**（主色 + 半粗），不加整块底色——底色会和左侧主干、分支线争视觉。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | `BranchMenu`：分组折叠、活动项沿分支高亮、左侧滑块；分组与选中值由调用方传入 | `web/src/components/branchMenu/index.tsx` | 改树形导航或分支动画 |
| `branchMenu.css` | 主干、分支线、滑块与选中态样式 | `web/src/components/branchMenu/branchMenu.css` | 改分支菜单外观 |

### icons/ —— 共享图标

`web/src/components/icons/` 放**被两个及以上页面消费**的图标。当前只有侧栏折叠钮与收起态气泡用的`PanelIcon`：主界面侧栏与 Agent 配置页共用，主界面使用 18px 分栏，默认使用 16px 三横线。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `PanelIcon.tsx` | 折叠/展开侧栏图标：分栏或三横线，只画形状；主界面折叠钮、收起态气泡与 agent 页折叠钮共用 | `web/src/components/icons/PanelIcon.tsx` | 改折叠图标形状 |

### segment/ —— 橡皮分段

`web/src/components/segment/` 是**橡皮分段**：胶囊底 + 白色滑块，切换时滑块先横向拉长跨过两槽、再收缩到目标。agent 页的「提示词 / 工具」与 test 页的「模板 / 组件 / 回归」共用，都放在侧栏顶部。

`size="sm"` 是侧栏尺寸（高 26、圆角全圆、按钮更窄），三个两字视图能在 248 宽的侧栏里排成一行；默认档留给将来更宽的场合。分段值由调用方传入，组件只负责播放过渡；滑块尺寸全部由 DOM 实测（`offsetLeft` / `offsetWidth`），不做百分比换算。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | `Segment`：切换时先拉长再收缩；初始化与尺寸变化时直接落位，卸载时清理定时器 | `web/src/components/segment/index.tsx` | 改分段交互或动画节奏 |
| `segment.css` | 胶囊底、分段按钮与滑块材质 | `web/src/components/segment/segment.css` | 改分段外观 |

### hoverCard/ —— 悬停浮窗

`web/src/components/hoverCard/` 是**悬停浮窗**：鼠标停在锚点上时，在锚点一侧渲染一张玻璃文本卡。当前只服务共享会话容器的轮次导航（`Stage.tsx`）；侧栏会话行已改为原生 `title` 与行尾操作，不再弹卡。

浮窗只承载文本，**不接收鼠标事件**（`pointer-events: none`）：它从锚点边缘外扩，不挡轮次导航与输入区，也不用处理「指针移入浮窗」的续命逻辑。层级 55 夹在浮标（50）与会话菜单（56）、弹窗（60）之间，弹窗打开时不会浮在其上。

**触摸不弹卡**：`useHoverCard` 绑的是 `onPointerEnter`，`pointerType === 'touch'` 直接返回；触屏上点行不会留下粘住不消失的信息卡。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 悬停浮窗：`useHoverCard()` 持有锚点与载荷（`bind(value)` 展开到锚点上，离开 80ms 后关闭，快速划过相邻锚点不闪；触摸指针直接跳过），`HoverCard` 用 portal 挂到 body、fixed 定位、按视口四边留白夹紧，`placement` 决定从锚点右侧还是左侧展开；**宽高一律交给 CSS，不做测量**，同一内容每次悬停结果必须一致 | `web/src/components/hoverCard/index.tsx` | 改悬停触发、定位、边界收敛或关闭时机 |
| `hoverCard.css` | 浮窗材质（叠 `.appGlass`）与三种文本行：`appHoverCardTitle` 单行省略、`appHoverCardMeta` 次要行、`appHoverCardText` 最多四行截断；**宽度上限写在标题与正文两个文字盒上（各 `min(300px, 100vw - 24px)`），容器 `width: max-content` 随内容撑开**——正文可用宽 300 是 12px 字宽的整数倍，最长行贴边，浮窗总宽约 326 | `web/src/components/hoverCard/hoverCard.css` | 改浮窗外观、宽度上限或文本截断 |

### 浮标能力（已迁出）

浮标的几何与位置存储已迁到 `web/src/utils/dockGeometry.ts` 与 `web/src/utils/dockStorage.ts`，浮层样式在 `web/src/styles/dock.css`。`components/` 不再有 `dock/`；主界面测试台直接引 `utils/`。

## 规则

### 引用方向

**1. 状态由调用方传入，组件不读 store。**

- **规则**：`Stage` / `Turn` / `LiveBody` / `RunStatus` / `ProcessRows` 一律 props 驱动，展开状态、开合状态由上层传入；本层组件内不做 `useSelector`。
- **为什么**：宿主每 40ms 合并下发一帧，重渲染范围必须能按 props 收窄；展开态集中在 `state.ui.processOpen`（键为会话 + 轮次）才有一致的默认值。
- **后果**：组件一旦绑死全局 store，重渲染范围无法按 props 收窄，流式期会出现整树重渲染。

### 单一真相源

**2. 助手正文只走 `AssistantBody`。**

- **规则**：流式正文（`LiveBody`）与历史条目的助手正文都渲染 `<AssistantBody>`，不在别处直接遍历 `content` 数组；正文里的展示块由它按标记切出，失败的单个工具结果由 `ToolResultCard` 按步序号织进轮次。
- **为什么**：文本顺序、间距、入场行为只有一份实现，文本写完那一瞬才不会跳变；展示块与正文同属一条序列，才可能做到「每条判断紧跟自己的展示」。
- **后果**：绕开它会立刻出现两条渲染路径，随后任何正文形态调整都要改两处并逐渐漂移。

**3. 工具结果只由 `data.kind` 决定业务组件。**

- **规则**：路由表 `TOOL_VIEWS` 是 `kind → 业务组件` 的单层表，18 种 kind 全覆盖，漏一个 `tsc` 就报；业务组件只读 `data`（`ToolResultOf<'kind'>`），不读 `text`、不自己拼 JSON，只把载荷投影成模板参数；模板只读业务组件给的展示字段。kind 归属哪个工具由 `@bgm/contract` 的 `RESULT_SPECS[kind].tool` 给，需要反查时不再遍历路由表。展示标记走的也是这条路：`show/resolve.ts` 先按意图合成出 `kind` 与载荷，再交给容器按 `kind` 路由；意图不是组件键，一个意图可以合成多种 kind（`airing` → `calendar`、`entities` → 三种搜索列表）。
- **为什么**：kind 全局唯一，双键只多一层命名空间、不提供额外区分；结果是上游事实，展示是布局选择，按种类路由才允许同一个工具在不同参数下出不同形态，也才允许结果种类继续增加。
- **后果**：把路由做成「工具名 → 一个组件」后，一个工具的多形态结果只能靠组件内部再分支，18 种结果会退化成 7 条互不相干的 if 链；把键降回工具名同样丢掉这个能力。

### 模块边界

**4. 业务层只做投影，模板层只做形态。**

- **规则**：业务组件只做「载荷 → 模板参数」：字段投影、分组键、排序、切片与文案，不传 JSX、不传渲染函数、不引 `parts/`；模板组件只吃展示字段，负责结构、排版与降级（同名副行、空值省略、图片兜底、链接协议），不认结果种类。视觉零件（封面、角标、排版、资料行、外链）只给模板与容器用，业务组件不引；`format/` 是文本转换的叶子，业务与模板都能用。
- **为什么**：把「数据从哪来」和「长什么样」分开，一种形态才只有一处实现；业务文件只回答「这张卡传什么」，改形态不会牵动 18 个结果。
- **后果**：一旦允许业务传 JSX 或渲染函数，布局就重新散回业务层，模板退化成配置壳，下一次改形态又要把 18 个文件翻一遍。

### 改动联动

**5. 新增一种结果种类改六处，不加模板。**

- **规则**：`packages/contract/src/tool-results.ts` 的 `ToolResultMap` 加一种载荷 → `packages/contract/src/results.ts` 的 `RESULT_SPECS` 加归属工具、默认展示意图与回链模板 → 在对应模板目录的 `cards/` 下加业务组件，并在 `views/registry.tsx` 挂一行映射 → `views/preview/index.tsx` 的 `SEEDS` 加中文名、分组与示例（`satisfies Record<ToolResultKind, PreviewSeed>` 会强制覆盖）→ 若这种结果要能被正文标记取到，`views/show/resolve.ts` 还要补按意图取数的分支 → 若这种结果携带别的实体（作品、人物、角色），`views/pool.ts` 的 `Writer` 还要把实体写进对应实体表。
- **为什么**：契约是编译期护栏（`ToolResultOf<K>` 逼着业务组件与宿主对齐），`RESULT_SPECS` 是路由键、默认意图与回链的唯一来源，路由表是运行期唯一入口；预览条目的工具名与组件名分别从 `RESULT_SPECS` 与 `TOOL_VIEWS` 派生，不再手写第二份；几处都改，`tsc` 才能保证「宿主有、前端也有」。只有出现新形态才建模板目录，新增结果一律先复用现有模板。
- **后果**：只改契约不改路由表 → 该种类永远回落成 JSON 文本；只改路由表不改契约 → 字段名靠猜，运行期静默丢字段；漏了 `RESULT_SPECS` → 外链退回归属工具的第一条模板或条目 `url`，不会报错；漏了 preview 种子 → `satisfies` 直接报错，实验室与工具页不会静默少一项；漏了 `show/resolve.ts` → 标记取不到数，正文只剩一句「这轮没有取到…」；漏了实体入池 → 别的意图引用这些 id 时同样取不到，只有控制台的 `[pool] 引用断链…` 能看见。

### 失败与降级

**6. 六种「不完美」各有归属，不能混用。**

- **规则**：**空结果**（`data` 是空数组、或 `calendar.days` 全空）→ 容器给场景化提示（换关键词、放宽评分下限、按分类浏览）；**失败**（`isError`）→ 显示宿主拼好的 `errorText`，容器前面加上工具中文名（「工具中文名 + 调用失败：原因」）；**未登记**（工具名或 kind 不在表里）→ 回落原始 JSON 并告警一次；**字段缺失** → 视图内逐字段降级；**正文取不到数** → 全缺时出一句「这轮没有取到 X，暂时无法展开。」并告警一次，只缺一部分时渲染命中的那几条、下方补一句「其中 N 项没有取到。」，原始标记只留在 `title`；**渲染期抛错** → `ContentErrorBoundary` 兜成 `ContentRaw`。同一轮重复的展示标记显示「同上」，取不到数的块不参与该判定。
- **为什么**：这几件事对用户意味着完全不同的东西——「确实没有」「上游出错」「前端不认识这种结果」「字段少了一个」「这轮没查到」「视图自己崩了」。压成同一张兜底卡，任何一条脏数据都会让整块变成转储。
- **后果**：把坏数据整块换成 JSON，会让同一份结果里正常的字段一起殉葬；反过来把未登记静默掉，则「上游加了一种新结果」会变成一片空白。

### 性能与窗口

**7. 会话容器只挂最近若干轮，入场动画只给正在生成的那一轮。**

- **规则**：`Stage` 首屏只渲染最后 `FIRST_WINDOW`（8）轮，更早的在顶部用「加载更早的对话（还有 N 轮）」按 `EARLIER_STEP` 补，补的时候按「距底部距离」还原滚动位置；`Turn` 的 `animate` 只在该轮正在生成时为真，历史轮次不挂 `BlockReveal`；窗口大小在切换会话时重置。
- **为什么**：整段历史一次挂载要付几十到几百毫秒主线程时间（实测 13 轮的长会话一次切换 ≈ 200–350ms 长任务），这期间界面是冻结的；`BlockReveal` 还会给每个内容块建 `IntersectionObserver` 重播入场。IM 式的「点一下立刻到」只能靠限制首屏工作量。
- **后果**：去掉窗口，长会话切换退回「点下去没反应、然后整屏卡一下」；`animate` 一律置真，历史视图会在滚动时重播入场。
