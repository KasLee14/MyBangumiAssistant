# mainPage：主界面

## 功能介绍

`web/src/page/mainPage/` 是**主界面**：侧栏 + 对话区两列（C01 删掉顶栏之后的形态），承载会话流、输入区、设置弹窗，以及空会话的首屏引导。侧栏「我的 Bangumi」入口把对话区切换成**主页**（在看 / 想看 / 订阅 / 下载四个分类的海报墙，右侧抽屉承载资源详情、订阅规则与下载选片），聊天视图与主页由 `me.open` 二选一。

它也是**测试台**的宿主页面：右下角的可拖动浮标（`components/eval/`）打开后是按分类分组的用例菜单（共享 `BranchMenu`），点一条弹出双栏弹窗——左栏按轮画「输入 → 思考 → 工具 → 回答」的步骤流水，右栏是指标验收与断言。点「开始执行」后由宿主新建会话、按脚本真实跑对话（主界面能看到逐轮输入与回答），弹窗轮询进度逐轮长出结果；**面板只负责选用例，不显示任何执行结果**。浮标只在主界面挂载（宿主侧能力见 `bangumi/docs/agents/utils/web/index.md`）。

它是**主界面的全局状态消费入口**：事件流、逐字摊平与目录同步三个生命周期订阅，以及主界面的全部 store 读取都发生在本页（侧栏响应式订阅在主界面与 agent 页各挂一次，见 [../../store/index.md](../../store/index.md) 规则 3）；`web/src/components/` 下的共享组件反过来一律 props 驱动（见 [../../components/index.md](../../components/index.md) 规则 1）。

**读法**：先按「要改什么」定位到下面的功能模块与对应分层文档，只打开那一篇；页面入口 `index.tsx` 只在改订阅挂载点或整页装配时才需要读。

## 索引

### 按场景分流

| 要改什么 | 在哪 | 先读哪篇 |
|---|---|---|
| 整页装配、三个生命周期订阅 | `web/src/page/mainPage/index.tsx` | 本页「规则」第 1 条 |
| 侧栏（品牌 / 连接状态 / 会话列表 / 底部入口行 / 工具管理入口）、两列骨架、收起态气泡、外壳图标 | `web/src/page/mainPage/components/shell/` | [components](components/index.md) |
| 输入卡、命令候选、发送与停止、思考强度 | `web/src/page/mainPage/components/composer/` | [components](components/index.md) |
| 设置 / 模型 / 模型选择 / 下载设置 / 历史会话弹窗 | `web/src/page/mainPage/components/dialog/` | [components](components/index.md) |
| 弹窗挂载与卸载、一次性提示 | `web/src/page/mainPage/components/overlays/` | [components](components/index.md) |
| 空会话首屏引导 | `web/src/page/mainPage/components/hero/` | [components](components/index.md) |
| 我的 Bangumi 主页（在看 / 想看 / 订阅 / 下载进度 / 账号 / 同步） | `web/src/page/mainPage/components/me/` | [components](components/index.md) |
| 测试台浮窗（本轮指标、用例列表、执行结果） | `web/src/page/mainPage/components/eval/` | [components](components/index.md) |
| 会话相对时间文案、凭据来源措辞 | `web/src/page/mainPage/utils/` | [utils](utils/index.md) |
| 页面皮肤（框架 / 输入区 / 弹窗 / 主页） | `web/src/page/mainPage/styles/` | [styles](styles/index.md) |
| 会话分组顺序 | `web/src/page/mainPage/constants/` | [constants](constants/index.md) |

### 分层文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [components](components/index.md) | 本页可视组件：外壳、输入区、弹窗、浮层挂载、首屏、主页 | `web/docs/agents/page/mainPage/components/index.md` | 改界面（含组件目录下的规则） |
| [utils](utils/index.md) | 本页逻辑（相对时间、凭据措辞） | `web/docs/agents/page/mainPage/utils/index.md` | 改时间文案或凭据来源说法 |
| [styles](styles/index.md) | 本页九件皮肤（含开屏与精修层） | `web/docs/agents/page/mainPage/styles/index.md` | 改本页样式 |
| [constants](constants/index.md) | 本页常量（会话分组顺序） | `web/docs/agents/page/mainPage/constants/index.md` | 改会话分组顺序 |

## 规则

### 模块边界

**1. 容器组件读 store，展示组件 props 驱动；订阅只挂页面入口，不下沉外壳。**

- **规则**：`Shell` / `Sidebar` / `Composer` / `DialogStage` 这些容器从 store 取数，按槽位把数据与回调交给子组件；`Hero` 与会话流、过程区组件一律 props 驱动，需要写全局状态时由容器注入回调（如 `Hero` 的 `onPick` / `onOpenSettings`）。事件流、逐字摊平、目录同步三个生命周期订阅调用在 `web/src/page/mainPage/index.tsx`，不下沉进外壳；侧栏响应式订阅（`useResponsiveCollapse`）主界面与 agent 页各在页入口挂一次。
- **为什么**：本页是 store 的主消费入口，而 `web/src/components/` 的共享组件不读 store（见 [../../components/index.md](../../components/index.md) 规则 1）——两层分工后，同一批组件才能在实验室预览与真实会话里渲染同一份数据，流式期的重渲染范围也才收得住；订阅驱动的是 store 里的共享状态，与外壳内部结构无关，放进外壳会让外壳的任何一次重挂载都重建事件流（见 [../../store/index.md](../../store/index.md) 规则 3）。
- **后果**：展示组件一旦自己读 store，它就回不到「同一批组件渲染模拟数据」的状态，实验室与首屏引导都要另写一套，流式期还会出现整树重渲染；订阅下沉则表现为事件流反复重连、流式一半停住。

### 单一真相源

**2. 同一件事的多个入口共用一份判定与措辞。**

- **规则**：会话列表（侧栏常驻 ↔ `/sessions` 弹窗）是同一件事的两个入口；判定与文案只写在一处（[utils](utils/index.md) 的 `relativeTimeLabel` / `sessionDayGroup`），两个入口只是不同的壳。
- **为什么**：两个入口显示的是同一句话、同一份状态；抄成两份后，任何一次措辞调整或分档边界调整都会只落在其中一处。
- **后果**：用户会在两个入口看到不同说法，据此以为状态不同，或以为其中一个入口已经过时。
