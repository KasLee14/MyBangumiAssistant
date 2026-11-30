# components：跨页面共享组件层

> 覆盖 `web/src/components/` ｜ 核对 2026-11-26

## 功能介绍

`web/src/components/` 是**跨页面共享**的组件层：助手正文与 11 种内容块的渲染、会话与过程区的渲染，以及动效组件封装。判据是「被两个及以上页面消费」——只被一个页面消费的组件在 `web/src/page/<页面>/components/`，不在这里。

本层分为三块：`web/src/components/content/`（内容块与正文）、`web/src/components/conversation/`（会话、轮次、过程区）、`web/src/components/motion/`（动效封装）。

## 索引

按功能模块分组。只被一个页面消费的组件不在这里，见该页的 `components.md`。

### content/ —— 内容块与正文

按下面几组分：**分发与注册**（加一种内容块从这里入手）、**校验**（载荷合法性）、**正文入口**（助手正文的唯一渲染路径）、**内容块渲染器**（各管一种载荷形态）。

#### 分发与注册

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 内容块分发器：只做信封三件事——`pending` → 骨架、`type` 未登记 → 丢弃 + 告警、其余交给组件并套 `ContentErrorBoundary`；并转出 `ContentBlockView`。**载荷判定不在这里** | `web/src/components/content/index.tsx` | 改内容块的分发与容错出口 |
| `registry.tsx` | 「type → 组件」注册表：`satisfies { [K in ContentKind]: … }` 要求每个 kind 都有组件；`CONTENT_KINDS` **由本表的键序派生**；`CONTENT_TITLES` 从 `CONTENT_META` 派生 | `web/src/components/content/registry.tsx` | 加 / 改 11 种内容块之一；查某个 type 由哪个组件渲染 |
| `meta.ts` | 聚合 11 张卡片的展示元数据（中文名、场景、工具名、根形态）；键序即工具声明与实验室左列顺序；`satisfies Record<ContentKind, ContentMeta>` 保证不漏 | `web/src/components/content/meta.ts` | 加 / 改某张卡片的中文名、场景或工具名 |

#### 载荷判定与降级

**判定与降级在各自组件里**，没有中央校验表。共享的只有收窄原语。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `payload.ts` | 12 种载荷共用的**收窄原语**（取字符串/数字/枚举/数组、按元素过滤、`miss` 记一次降级），以及图片域名白名单 `readImage`。**不含任何 kind 知识**：一旦出现「哪几种 kind 共用一个规则」，规则就又回到了中心化 | `web/src/components/content/payload.ts` | 加 / 改某个数值或数组的收窄方式；改图片白名单 |
| 各 `impl/<Kind>/index.tsx` 里的 `readXxx` | 该 kind 自己的判定与局部降级策略（丢哪一项、回落到什么、什么时候整块不可渲染）。模块私有，只有本组件的 `view` 入口会调 | `web/src/components/content/impl/` | 改某一种载荷「坏了怎么显示」 |

#### 正文入口与 Markdown

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `MessageBlocks.tsx` | **助手正文唯一渲染入口**（文本 + 内容块），带块级 `memo` 比较以压住流式期的重渲染 | `web/src/components/content/MessageBlocks.tsx` | 改助手正文（文本 + 内容块）的排布与重渲染规则 |
| `markdown.tsx` | 手写 Markdown 子集渲染：粗体、行内码、链接、表格、分隔线 | `web/src/components/content/markdown.tsx` | 改助手正文里的 Markdown 渲染 |

#### 骨架、兜底与原始数据

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `ContentSkeleton.tsx` | `pending` 骨架：与 kind 无关；扫光由 `aria-busy` 开关，不要求与真实块等高 | `web/src/components/content/ContentSkeleton.tsx` | 改「加载中」骨架 |
| `ContentRaw.tsx` | 「整块不可渲染」的出口：一句说明 + 折叠的原始 JSON。**由各组件决定何时调**，分发器不判断 | `web/src/components/content/ContentRaw.tsx` | 改原始数据兜底块 |
| `ContentErrorBoundary.tsx` | 最后一道兜底：catch 组件渲染期抛错，回落成 `ContentRaw`；载荷引用变化即重试 | `web/src/components/content/ContentErrorBoundary.tsx` | 改「判定漏了」时的兜底行为 |

#### 内容块渲染器

每个卡片一个目录：`impl/<Kind>/index.tsx`（Props + 渲染）与 `impl/<Kind>/<Kind>.meta.ts`（中文名、场景、工具名、根形态）。`index.tsx` 的 Props interface 是协议类型的唯一源头，根脚本据此生成宿主契约。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `impl/SubjectCards/index.tsx` | 内容块 `SubjectCards`：条目卡与收藏卡 | `web/src/components/content/impl/SubjectCards/index.tsx` | 改 `SubjectCards` 内容块 |
| `impl/StatsCard/index.tsx` | 内容块 `StatsCard`：统计条/柱 + 数字滚动；`ratio` 越界由组件夹取 | `web/src/components/content/impl/StatsCard/index.tsx` | 改 `StatsCard` 内容块 |
| `impl/ProgressView/index.tsx` | 内容块 `ProgressView`：章节进度（数值条 + 章节格 + 状态文字） | `web/src/components/content/impl/ProgressView/index.tsx` | 改 `ProgressView` 内容块 |
| `impl/InfoBox/index.tsx` | 内容块 `InfoBox`：名称–值信息栏（`dl` + CSS 网格） | `web/src/components/content/impl/InfoBox/index.tsx` | 改 `InfoBox` 内容块 |
| `impl/DataTable/index.tsx` | 内容块 `DataTable`：结构化表格 + 本地表头排序（宿主给的默认序有意义）；默认展示前 10 行，超出可展开 | `web/src/components/content/impl/DataTable/index.tsx` | 改 `DataTable` 内容块 |
| `impl/CommentList/index.tsx` | 内容块 `CommentList`：公开评论列表；作者、评分、时间与正文，长文可折叠 | `web/src/components/content/impl/CommentList/index.tsx` | 改 `CommentList` 内容块 |
| `impl/TagCloud/index.tsx` | 内容块 `TagCloud`：标签云（按人数分三档字号与字重，纯展示 `span`） | `web/src/components/content/impl/TagCloud/index.tsx` | 改 `TagCloud` 内容块 |
| `impl/Gallery/index.tsx` | 内容块 `Gallery`：横向卡片，逐卡记录封面加载失败并回落首字占位块 | `web/src/components/content/impl/Gallery/index.tsx` | 改 `Gallery` 内容块 |
| `impl/QuoteBlock/index.tsx` | 内容块 `QuoteBlock`：引用块；`mono` 时用 `<pre>`，正文区限高滚动 | `web/src/components/content/impl/QuoteBlock/index.tsx` | 改 `QuoteBlock` 内容块 |
| `impl/Callout/index.tsx` | 内容块 `Callout`：四态提示；图标是装饰，语义由可见文字承担 | `web/src/components/content/impl/Callout/index.tsx` | 改 `Callout` 内容块 |
| `impl/LinkList/index.tsx` | 内容块 `LinkList`：链接列表；`target="_blank"` 必配 `rel="noreferrer"` | `web/src/components/content/impl/LinkList/index.tsx` | 改 `LinkList` 内容块 |

### conversation/ —— 会话、轮次与过程区

分三组：**会话容器**（滚动与轮次导航）、**轮次与流式**（一个轮次怎么拼、流式期画什么）、**过程区**（思考与工具行）。

#### 会话容器

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Stage.tsx` | 会话容器：滚动、贴底跟随（`ResizeObserver` 观察 flow 尺寸，绕开容器的平滑滚动）、轮次高亮与导航；首屏只挂最近 8 轮，更早的由顶部按钮按需补；`loading` 时先渲染占位（骨架 + 「正在打开会话…」），滚动停稳 150ms 后才量轮次位置；完整祖先链 `.appStageScroll > .appStageFlow > .appStageColumn > .appTurn` 是屏外优化的前提 | `web/src/components/conversation/Stage.tsx` | 改会话滚动、贴底跟随、轮次高亮与导航、首屏窗口大小或打开会话的占位 |

#### 轮次与流式

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Turn.tsx` | 一个轮次：用户气泡 → 头行 → 过程行 → 主体（正文/通知/错误/确认卡）→ 流式正文 → 运行状态行 / 轮尾。正在跑的那一轮由 `live` 传入流式数据，顺序与落定后同一套；`pacedTail` 期间保持运行态，只藏最后一条助手正文 | `web/src/components/conversation/Turn.tsx` | 改一个轮次的结构（气泡 / 头行 / 过程 / 主体 / 状态 / 轮尾） |
| `LiveBody.tsx` | 流式正文：沿用 `.assistantBody` 的外观渲染 `MessageBlocks`，末尾挂光标（光标单独一行） | `web/src/components/conversation/LiveBody.tsx` | 改流式正文的外观或光标位置 |
| `RunStatus.tsx` | 运行状态行：`梗......用时 N 秒`，每秒刷新；梗由 `runBanner` 按起始时刻取，上方分隔线由调用方决定 | `web/src/components/conversation/RunStatus.tsx` | 改运行中的状态行文案、计时节奏或分隔线 |
| `MessageParts.tsx` | 原子行：`UserBubble` / `NoticeRow` / `ErrorRow` / `SessionBanner`，全部 props 驱动 + `memo` | `web/src/components/conversation/MessageParts.tsx` | 改用户气泡、提示行、错误行、会话头 |
| `ConfirmationCard.tsx` | 写入确认卡：待授权 / 已授权 / 已取消；`answering` 只用于防重复提交，不是宿主 `busy` | `web/src/components/conversation/ConfirmationCard.tsx` | 改写入确认卡 |
| `TurnActions.tsx` | 轮尾操作行：复制（1 秒后换勾）、本轮用量、结束时刻，图标左对齐 | `web/src/components/conversation/TurnActions.tsx` | 改轮尾「复制回答」、用量入口与时刻 |
| `TurnUsage.tsx` | 本轮用量：胶囊（数据库图标 + `用量 57.8k tok`）与明细浮层（缓存命中 / 未缓存输入 / 缓存读取 / 缓存写入 / 输出，有费用时补一行） | `web/src/components/conversation/TurnUsage.tsx` | 改用量胶囊或浮层的字段与排版 |
| `ActionIcons.tsx` | 轮尾与用量图标：复制、完成、用量三枚描边图标 | `web/src/components/conversation/ActionIcons.tsx` | 改轮尾图标形状或尺寸 |

#### 过程区

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `ProcessGroup.tsx` | 过程区：轮首头行（运行「正在…」/ 落定「已完成，用时」）+ 过程行列表；无过程项时头行不可点、不画箭头；一级折叠，`hidden="until-found"`；流式思考以合成行挂在列表末尾 | `web/src/components/conversation/ProcessGroup.tsx` | 改过程区头行文案、折叠与耗时 |
| `ProcessRows.tsx` | 过程区原子行：思考行与工具行；含 `useUntilFound`（维护 `hidden="until-found"`） | `web/src/components/conversation/ProcessRows.tsx` | 改工具行 / 思考行的行内形态与展开体 |
| `ProcessIcons.tsx` | 过程区图标：14px 自绘 SVG，按工具族区分（与侧栏图标不是一套） | `web/src/components/conversation/ProcessIcons.tsx` | 改过程区图标 |

### motion/ —— 动效封装

`web/src/components/motion/` 放跨页面复用的动效件；只被主界面消费的动效在 `web/src/page/mainPage/components/` 里。全部由 CSS 与原生 API 实现，不引第三方动画库，节奏统一取 `constants/motion.ts` 与 `--app-dur-*` / `--app-ease-*`。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `BlockReveal.tsx` | 内容块进入滚动视口时淡入上移，只播一次 | `web/src/components/motion/BlockReveal.tsx` | 改内容块入场（现用于 `MessageBlocks`，流式期不挂） |
| `StatNumber.tsx` | 统计主数字逐位滚动到目标值 | `web/src/components/motion/StatNumber.tsx` | 改主数字滚动（现用于 `StatsCard`） |
| `CalloutAura.tsx` | 提示卡背后的两条反向流光，纯装饰 | `web/src/components/motion/CalloutAura.tsx` | 改提示卡外观（现用于 `Callout`） |
| `HoverSheen.tsx` | 悬停掠光，移开不扫回 | `web/src/components/motion/HoverSheen.tsx` | 改标签云悬停反馈（现用于 `TagCloud`） |
| `StreamingCursor.tsx` | 流式正文末尾的闪烁光标 | `web/src/components/motion/StreamingCursor.tsx` | 改流式光标（现用于 `LiveBody`） |

## 规则

### 引用方向

**1. 状态由调用方传入，组件不读 store。**

- **规则**：`Stage` / `Turn` / `LiveBody` / `RunStatus` / `ProcessRows` 一律 props 驱动，展开状态、开合状态由上层传入；本层组件内不做 `useSelector`。
- **为什么**：宿主每 40ms 合并下发一帧，重渲染范围必须能按 props 收窄；卡片实验室也要用同一批组件渲染同一份数据。
- **后果**：组件一旦绑死全局 store，实验室无法复用，流式期会出现整树重渲染。

### 单一真相源

**2. 助手正文只走 `MessageBlocks`。**

- **规则**：流式正文与历史条目的助手正文都渲染 `<MessageBlocks>`，不在别处直接遍历 `content` 数组。
- **为什么**：文本块与内容块的顺序、间距、入场行为只有一份实现，文本写完那一瞬才不会跳变；流式期的块级 `memo` 比较也挂在这里。
- **后果**：绕开它会立刻出现两条渲染路径，随后任何正文形态调整都要改两处并逐渐漂移。

### 模块边界

**3. 内容块组件是纯展示（判定只回答「能不能渲染」）。**

- **规则**：载荷由宿主给——组件不换算单位、不生成业务文案、不重排数据顺序；组件内的 `readXxx` 同理，只做类型收窄与降级选择，**不做业务裁决**（不判断 URL 可达、不判断交叉引用是否成立）。这条与 `web/src/components/content/payload.ts` 顶部写的三条边界一致。
- **为什么**：宿主已经算好并校验过；前端再算一次就是第二份真相。
- **后果**：同一件事出现两个数，且不一致时无人知道该信哪个。

### 改动联动

**4. 新增第 13 种内容块改四处，宿主契约与实验室由根脚本产出。**

- **规则**：新建 `impl/<Kind>/index.tsx`（Props + 渲染）与 `impl/<Kind>/<Kind>.meta.ts`（title / usage / toolName / root）→ `web/src/components/content/meta.ts` 聚合一行 → `web/src/components/content/registry.tsx` 加 render 一项 → 跑 `npm run gen:content`（仓库根）。
- **为什么**：组件 Props 是唯一类型源；`meta.ts` 的 `satisfies Record<ContentKind, ContentMeta>` 与 registry 的 `satisfies { [K in ContentKind]: … }` 分别保证「元数据不漏」与「渲染不漏」；契约包 `packages/contract/src/content/index.ts`（zod schema、11 个展示工具、协议类型）与实验室 `content-cards.generated.json` 都从同一批 Props 生成，不再手写。
- **后果**：漏 meta 或漏 render → **编译失败**；改了 Props 没重跑生成器 → `npm run check:cards` 失败；`protocol.ts` 的 `ContentBlockPayload`、11 个展示工具的 `props` 参数、系统提示词路由会随生成物自动更新。只有样式（`content.css`）与图片白名单没有编译护栏。

### 失败与降级

**5. 三种「不完美」各有归属，不能混用。**

- **规则**：`pending`（载荷还没到）→ 分发器的 `ContentSkeleton`；**载荷坏了** → 由该组件的 `readXxx` 就地降级（丢坏项、字段回落、格子留空），用户侧不显示任何问题痕迹，诊断只进开发期 `console.warn`；**结构性失败**（载荷根不是对象、必填数组不是数组）→ 该组件渲染 `ContentRaw`；**渲染期抛错** → `ContentErrorBoundary` 兜成 `ContentRaw`。
- **为什么**：这四件事对用户意味着完全不同的东西——「还没到」「有一条数据缺字段」「整块给的东西完全不对」「组件自己崩了」。改造前它们被压成一张通用降级卡（kind + 问题清单 + 原始 JSON），任何一条脏数据都会让整块变成转储。
- **后果**：把坏数据整块换成 `ContentRaw`，会让 5 张正常卡片陪一条坏数据殉葬；反过来把结构性失败渲染成空态，则会让「上游发了个数组给我」这种错误静默无害地过去。

**6. 空态与降级是两件事。**

- **规则**：数组是空数组 → 正常空态（`.contentEmpty` 文案，不留任何问题痕迹）；数组根本不是数组 → `ContentRaw`。判定依据是「结构对不对」，不是「有没有内容」。
- **为什么**：空是业务事实（还没有收藏、章节未同步），坏是数据事故；两者混用会让事故伪装成正常。
- **后果**：全部子项都被剔除时走空态，是刻意的——那说明宿主给的都是坏项，但用户只需要知道「这里没有可显示的东西」，细节在控制台。

### 性能与窗口

**7. 会话容器只挂最近若干轮，入场动画只给正在生成的那一轮。**

- **规则**：`Stage` 首屏只渲染最后 `FIRST_WINDOW`（8）轮，更早的在顶部用「加载更早的对话（还有 N 轮）」按 `EARLIER_STEP` 补，补的时候按「距底部距离」还原滚动位置；`Turn` 的 `animate` 只在该轮正在生成时为真，历史轮次不挂 `BlockReveal`；窗口大小在切换会话时重置。
- **为什么**：整段历史一次挂载要付几十到几百毫秒主线程时间（实测 13 轮的长会话一次切换 ≈ 200–350ms 长任务），这期间界面是冻结的；`BlockReveal` 还会给每个内容块建 `IntersectionObserver` 重播入场。IM 式的「点一下立刻到」只能靠限制首屏工作量。
- **后果**：去掉窗口，长会话切换退回「点下去没反应、然后整屏卡一下」；`animate` 一律置真，历史卡片会在滚动时重播入场。
