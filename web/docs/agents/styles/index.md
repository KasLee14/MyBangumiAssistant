# styles：通用样式与令牌层

## 功能介绍

`web/src/styles/` 是**跨页面通用**的样式与令牌层，手写 CSS（无 Tailwind、无 CSS-in-JS、无 CSS Modules、无预处理器）。分两块：

- `web/src/styles/base/` 是**令牌层**，按族分七个目录（color / typography / motion / space / elevation / shape / interaction），只写 `:root` 变量与全局伪元素规则；
- `web/src/styles/common.css` 是跨入口共用的**表面原语**（顶栏骨架、玻璃浮起层、可选中行、空态、微标签），`web/src/styles/views.css` 是**工具结果视图样式**（`v*` 前缀，按模板分族：`vCard*` / `vTile*` / `vChar*` / `vStaff*` / `vEpBlock*` / `vCal*` / `vColl*` / `vRes*` / `vCmt*` / `vDetail*` / `vDossier*` / `vEpSum*`；共享零件另有 `vPoster*` / `vScore*` / `vKv*` 等）。

页面专有的样式在 `web/src/page/<页面>/styles/`。令牌是全局的，不属于任何页面。

## 索引

按功能模块分组：**令牌层**按族拆文件（改配色、字体、间距先来这里），**共享形态**是跨入口的表面原语与工具结果视图样式，**引入链**在 `web/src/main.tsx`。

### base/ —— 令牌层（按族分）

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `color/bgm.css` | Bangumi 令牌：`--bgm-*`（主色 `#ec6570` 及其混白/混深派生、文字色阶、语义色、焦点色）；**只有令牌定义，无形态规则** | `web/src/styles/base/color/bgm.css` | 改品牌色、表面与描边、语义色 |
| `color/app.css` | `--app-*` 外观层令牌：浮层材质（`--app-glass-*`）、发丝描边、markdown 字号轴等；来源与清理历史见文件头 | `web/src/styles/base/color/app.css` | 改 `--app-*` 外观层令牌 |
| `typography/typography.css` | Montserrat 三条 `@font-face`、字体栈 `--bgm-font` / `--bgm-mono`、字号阶梯 `--app-font-*`（含 markdown 四档）、`--app-line-base`、`--app-tracking-*` | `web/src/styles/base/typography/typography.css` | 改字体栈、`@font-face` 或字号阶梯 |
| `typography/fonts/` | Montserrat 三个 `woff2`（light / regular / medium）与 OFL 许可文本 | `web/src/styles/base/typography/fonts/` | 换字体文件 |
| `motion/motion.css` | `--app-dur-*` / `--app-ease-*` / `--app-shift-*` / `--app-stagger`，与 `web/src/constants/motion.ts` 一一对应 | `web/src/styles/base/motion/motion.css` | 改时长、缓动、入场位移、错峰间隔（必须与 `web/src/constants/motion.ts` 同步） |
| `space/space.css` | 4px 网格间距八档 `--app-space-*`、侧栏宽 `--app-sidebar-full` / `--app-sidebar-content` | `web/src/styles/base/space/space.css` | 改间距刻度或侧栏宽度 |
| `elevation/elevation.css` | 玻璃三枚 `--app-glass-*`（浮起层的唯一来源）与阴影七档 `--app-shadow-*`（edge / raised / chip / card / panel / lift / lift-hover；edge 是侧栏边缘投影，主界面与 agent 页共用，后两档是展示卡的静止与悬停） | `web/src/styles/base/elevation/elevation.css` | 改阴影或玻璃浮起层材质 |
| `shape/shape.css` | 圆角 `--bgm-r-*` 与五档语义 `--app-radius-*`（元素越小圆角越小，`card` 专供展示卡）、`--dsw-corner-shape` 的超椭圆曲率 | `web/src/styles/base/shape/shape.css` | 改圆角半径或超椭圆曲率 |
| `interaction/interaction.css` | 焦点环（`:focus-visible` 与指针模态下的抑制）与滚动条皮肤（`--app-scrollbar-*`） | `web/src/styles/base/interaction/interaction.css` | 改焦点环或滚动条皮肤 |

### 共享形态样式

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `common.css` | 跨入口共用的表面原语：玻璃浮起层、展示卡 `.appCard`（全站展示块的唯一材质来源）、可选中行、空态、微标签与胶囊；列表入场已移入组件（motion），本文件不再有动效规则；**不新增色值** | `web/src/styles/common.css` | 改卡片材质、空态、微标签等共享原语 |
| `views.css` | 工具结果视图样式：`.v*` 前缀，按 `web/src/components/views/template-cards/` 的 12 个模板分族（作品卡片 `vCard*`、头像砖 `vTile*`、角色分组 `vChar*`、名单分组 `vStaff*`、章节格 `vEpBlock*`、放送表 `vCal*`、收藏行 `vColl*`、资源卡 `vRel*`、评论卡 `vCmt*`、详情面板 `vDetail*`、档案 `vDossier*`、单集摘要 `vEpSum*`），共享零件用跨模板前缀（`vPoster*`、`vScore*`、`vKv*`、`vMeta`、`vSrc*`）；**外壳 `.viewBlock` 只留内边距，卡材质由 `.appCard` 提供**；放送表有周历与单日两种形态：单日卡片栅格是 `.vCalGrid[data-single="1"]`；正文里等待展示标记的 `.showPending`（低对比、1.2s 呼吸、减少动效即停）也在这里 | `web/src/styles/views.css` | 改工具结果视图（作品卡片、头像砖、角色分组、放送表、详情面板、评论卡…）的样式 |
| `dock.css` | 浮标与浮层面板的共享样式：`.dockButton`（44px 玻璃圆钮）、`.dockPanel`（360×560 玻璃浮层）及其头部/主体骨架；浮标与面板给主界面测试台用 | `web/src/styles/dock.css` | 改浮标与浮层的共用材质、尺寸 |

### 样式引入链与页面皮肤

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `main.tsx`（在 `web/src/`） | 共享样式与主界面样式引入链的定义处 | `web/src/main.tsx` | 改样式引入顺序（顺序是契约） |
| `page/agent/styles/agent.css` | Agent 配置页皮肤：配色变量与白底、侧栏 `.agentSide`（白底 + 边缘投影 + 收起位移）、顶部居中分段、卡片内排版与预览；栅格与列宽过渡由共享 `.appFrame` 提供，本文件不重复定义 | `web/src/page/agent/styles/agent.css` | 改配置页外观 |
| `page/<页面>/styles/` | 页面专有皮肤（主界面的 `frame*` / `composer*`，实验室的 `lab*`，工具管理页的 `tools*`，只新增自己的类） | `web/src/page/<页面>/styles/` | 改某个页面的皮肤 |
| `page/mainPage/styles/fusion.css` | 主界面精修层：排在 `eval.css` 之后，统一覆盖侧栏、会话流、过程区、输入卡、过程胶囊与 toast 的外观和动效；改主界面视觉优先改这里 | `web/src/page/mainPage/styles/fusion.css` | 改主界面精修外观或动效 |
| `page/mainPage/styles/fusion-dialog.css` | 弹窗精修层：紧随 `fusion.css`，统一遮罩、表面、入场 / 退场、二级页过渡与设置项 | `web/src/page/mainPage/styles/fusion-dialog.css` | 改通用弹窗外观或动效 |

## 规则

### 单一真相源

**1. 只有浅色一套外观，派生色从令牌算。**

- **规则**：不写主题切换、不写 `data-*` 主题分支；需要浅底/深字或强调色时用 `color-mix()` 从 `--bgm-*` / `--app-*` 现算，不写死十六进制。
- **为什么**：换主色时全部派生色跟着变；界面本来就只交付浅色。
- **后果**：写死的色值会在配色调整后成为唯一的残留色块，且不易被搜索出来。

### 归位与命名

**2. 令牌按族分文件。**

- **规则**：改令牌去 `web/src/styles/base/` 的对应族；重构前的旧路径已经不存在，清单见「不要去找的旧路径」。
- **为什么**：按族拆开后一档取值只有一个来源；但多条 CSS 注释与组件注释还停留在重构前的写法，照着找会落空。
- **后果**：误判「文件丢了」，或按旧路径新建一份重复的令牌文件，从此出现两套取值。

**3. 类名按前缀分区。**

- **规则**：共享原语用 `app*`（如 `.appNavRow`、`.appEmpty`、`.appFallbackPage`），浮标与浮层面板用 `dock*`（`.dockButton` / `.dockPanel`），工具结果视图用 `v*` 且按模板分族（`vCard*` / `vTile*` / `vChar*` / `vStaff*` / `vEpBlock*` / `vCal*` / `vColl*` / `vRes*` / `vCmt*` / `vDetail*` / `vDossier*` / `vEpSum*`），跨模板共用的零件用中性前缀（`vPoster*` / `vScore*` / `vKv*` / `vMeta` / `vSrc*`），页面皮肤用该页前缀（`frame*` / `composer*` / `lab*` / `tools*`）。令牌用 `--bgm-*`（品牌）与 `--app-*`（外观层）；唯一的例外是从上游继承的 `--dsw-corner-shape`（超椭圆曲率，见 `web/src/styles/base/shape/shape.css`）。
- **为什么**：页面皮肤只应新增自己的类，不覆写既有组件的类——两个入口才能共用同一批组件而不互相污染。
- **后果**：跨页覆写会导致「改工具管理页样式、主界面跟着变」，而且很难定位。

### 模块边界

**4. `base/` 只写令牌，不写形态。**

- **规则**：`web/src/styles/base/` 里的文件只定义 `:root` 变量（外加焦点环、滚动条这类全局伪元素规则），组件形态规则写在 `common.css` / `views.css` / 各页 `styles/` 里。
- **为什么**：令牌层与形态分层后，「换配色」不必翻组件样式，「改组件」也不会误动全局取值。
- **后果**：形态规则混进令牌文件后，任何一次配色调整都可能连带改掉某个组件的盒子模型。

### 改动联动

**5. JS 与 CSS 的动效令牌一一对应。**

- **规则**：`web/src/styles/base/motion/motion.css` 与 `web/src/constants/motion.ts` 是同一套刻度（CSS 侧给过渡用，JS 侧给 motion 的 `transition` 用），改一处必须同时改另一处；JS 侧只保留被 motion 消费的档位，CSS 侧可以多出只在样式里用的曲线。
- **为什么**：同一个过渡若出现两条曲线，界面上会看到两种节奏。
- **后果**：缓动或时长只在一边改，同一组件的 CSS 过渡与 JS 动画速度不一致，观感是「卡一下」。

### 顺序契约

**6. 样式引入顺序是契约。**

- **规则**：共享链由 `web/src/main.tsx` 决定，其他三页的专用皮肤由各自 index.tsx 按需引入，不跨页依赖：

  ```
  base 七族令牌 → common.css → hoverCard.css → branchMenu.css → segment.css → dock.css → 主界面（frame / launch / meEntry / composer / cards / modal）→ eval.css → fusion.css → fusion-dialog.css → views.css → 按路由选择 tools.css、agent.css 或（lab.css → test.css → regression.css）
  ```

- **为什么**：令牌层只写变量（顺序不影响取值），形态层则依赖先后覆盖；`views.css` 必须在页面皮肤之前（页面皮肤可以覆写视图形态，实验室就是用 `.lab*` 包住真实视图）；主界面精修层必须在 `meEntry.css` 之后才能覆盖侧栏与弹窗，又必须排在 `views.css` 之前，避免抢走工具结果视图的形态。
- **后果**：把某页皮肤提到 `views.css` 之前，会被视图样式反向覆盖；令牌层放最后虽不影响变量，但会让「谁定义颜色」的阅读顺序失真。

### 展示卡

**7. 展示块只从 `.appCard` 取材质。**

- **规则**：页面里的展示块统一挂 `.appCard`（白底 + 发丝边 + `--app-radius-card` 圆角 + `--app-shadow-lift`，悬停换 `--app-shadow-lift-hover` 并抬升 3px）；页面类只写布局与内边距，不再重复 `border` / `background` / `border-radius` / `box-shadow` / `transition`。浮层不在此列——弹窗与玻璃面板继续用 `.appGlass`。
- **为什么**：立体感、圆角与抬升幅度是同一件事，只应有一个来源；分散到各页后，调一次阴影要翻五个文件，而且容易只改到一半。
- **后果**：两套卡并存时，页面之间会出现「看起来差不多、手感不同」的细节差，且换配色时残留色块只能靠肉眼找。

**8. 展示卡的阴影要靠容器留出绘制区。**

- **规则**：会话流里的轮次容器 `.appTurn` 用 `padding: 0 12px 14px` 配 `margin: 0 -12px -14px` 给阴影留出绘制区（内容宽度与轮次间距都不变）；任何容器改用 `content-visibility`、`contain: paint` 或 `overflow: hidden` 前，先确认卡片的阴影仍落在绘制区内。
- **为什么**：这些裁剪按容器 border box 截断后代绘制，阴影会被切掉；实验室的预览容器没有这层裁剪，视觉基线因此看不出问题。
- **后果**：阴影在真实会话里只剩左侧一截硬边、右侧整条消失，看起来像阴影参数没生效，实际是容器裁的。

## 不要去找的旧路径

下列路径在目录重构后**已不存在**。部分 CSS 注释与组件注释还停留在旧写法，照着找会落空：

| 旧路径 | 现状 |
|---|---|
| `web/src/styles/tokens.css` | 令牌已按族拆进 `web/src/styles/base/`（color / typography / motion / space / elevation / shape / interaction） |
| `web/src/styles/bgm.css` | 已拆成 `web/src/styles/base/color/bgm.css` |
| `web/src/components/motion/motionTokens.ts` | 动效令牌现在在 `web/src/constants/motion.ts` 与 `web/src/styles/base/motion/motion.css` |
| `web/src/components/common/` | 跨页面共享的表面原语现在在 `web/src/styles/common.css` 与 `web/src/components/` 下的各层目录 |
| `web/src/page/library/` | 内容组件库文档页已整页删除；`.lib*` 皮肤、`AppTopBar` 与视口入场（`.appReveal`）随之一并移除 |
| `web/src/styles/content.css` | 11 种内容块退场后删除；工具结果改由 `web/src/styles/views.css`（`v*` 前缀）渲染 |

对话过程折叠时由 .processRow 裁剪溢出，避免隐藏步骤撑大滚动范围。作品网格不足四项时外框贴合卡片，档案相框按原始比例限宽限高。收藏短评由内层截断两行，外层负责内边距。
