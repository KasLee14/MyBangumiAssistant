# components：主界面可视组件

## 功能介绍

`web/src/page/mainPage/components/` 是主界面**页面专有**的可视组件，按功能模块分七个子目录：`shell/`（外壳）、`composer/`（输入区）、`dialog/`（弹窗）、`overlays/`（浮层挂载）、`hero/`（首屏）、`me/`（我的 Bangumi 主页）、`eval/`（测试台）。

判据是「只被主界面消费」——被两个及以上页面消费的组件在 `web/src/components/`（见 [../../../components/index.md](../../../components/index.md)）。本页的容器组件从 store 取数，展示组件 props 驱动（见 [../index.md](../index.md) 规则 1）。

## 索引

按场景找：改哪一块就只读该子目录的表（见 [../index.md](../index.md) 的「按场景分流」）。

### shell/ —— 外壳

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Shell.tsx` | 主界面外壳：**唯一的装配点**；只做两件事——从 store 取数、按槽位交给组件，业务逻辑一律不在这里（唯一例外是首屏入口与追问胶囊共用的发送回调注入）；`me.open` 为真时主区域换成 `MeView`，否则渲染聊天 `Stage` | `web/src/page/mainPage/components/shell/Shell.tsx` | 改两列骨架的槽位组合；加一个新的界面区域 |
| `LaunchFrame.tsx` | 从首页启动时播放一次 2.2 秒开屏，主界面同步挂载，过渡时禁用底层交互。点击或 Esc 跳过，减少动态效果时直接进入 | `web/src/page/mainPage/components/shell/LaunchFrame.tsx` | 改启动时机或跳过行为 |
| `Brand.tsx` | 开屏与侧栏共用的图标和字标 | `web/src/page/mainPage/components/shell/Brand.tsx` | 改品牌内容 |
| `Sidebar.tsx` | 侧栏：品牌（双击进测试页 `/test`）· 双行标题与实时连接状态 · 折叠钮 / 开启新对话 / **「我的 Bangumi」导航行（位于新对话与会话列表之间，打开主页并高亮）** / 分组会话列表 / 列表末尾的「已归档」入口（收起时只显示图标、计数与箭头，展开后列出归档会话） / 底部入口行（工具管理入口与设置入口）；点会话行当场高亮（乐观选中，`ui.pendingSessionId` 优先于 `stream.sessionId`），「开启新对话」常可点、连点只发一次；点会话或新对话会先关闭主页；未发送的草稿会话只在**当前**时以「新对话」占位行显示在最前（无时间、无菜单），其余草稿行一律不列；行入场由 motion 在挂载时播一次，列表重排不重播；会话行悬停时由共享 `HoverCard` 在行右侧弹出「标题 + 最后对话时间」（原生 `title` 已取消，浮窗不显示会话文件路径与消息条数）；会话行尾「···」唤起 `SessionMenu` 浮窗（置顶 / 归档），菜单同时只开一个；屏外行与分组标题用 `content-visibility` 跳过布局与绘制 | `web/src/page/mainPage/components/shell/Sidebar.tsx` | 改侧栏任一行、会话分组、归档入口或菜单开合 |
| `SessionRow.tsx` | 会话行：`.appNavItem` 容器 + 标题 / 时间行 + 行尾「···」按钮；`order` 给出时用 motion 播一次入场，归档组传 `null` 跳过动效 | `web/src/page/mainPage/components/shell/SessionRow.tsx` | 改单行会话的标题、时间或更多按钮 |
| `SessionMenu.tsx` | 会话行的更多菜单浮窗：portal 到 body 后 fixed 定位在触发按钮旁（右侧放不下就翻到左侧、上下同理），含「置顶 / 取消置顶」与「归档 / 取消归档」；打开时聚焦第一项，开合与回调由侧栏给 | `web/src/page/mainPage/components/shell/SessionMenu.tsx` | 改菜单项、定位或浮窗样式 |
| `CollapseBubbles.tsx` | 收起态左上角的品牌图标与两个入口气泡；绝对定位在 `.appFrame` 上（不参与 grid），只在收起态可见 | `web/src/page/mainPage/components/shell/CollapseBubbles.tsx` | 改收起态入口 |
| `icons.tsx` | 外壳图标（侧栏与收起态气泡共用）：16×16、`currentColor`、屏幕折算 1.4px；含新建会话、「我的 Bangumi」人形、置顶上箭头、归档收纳盒、更多三点、工具管理扳手与设置齿轮共七枚；折叠钮的分栏图标已移到共享层 `web/src/components/icons/PanelIcon.tsx`（agent 页也用） | `web/src/page/mainPage/components/shell/icons.tsx` | 改外壳图标；加一枚新图标 |

### composer/ —— 输入区

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Composer.tsx` | 输入卡 + 命令候选：卡片由 `PointerGlow` 提供底色与指针跟随辉光；草稿在 store 中按会话保存，提交标记与补全状态留在组件内；进行中只由右侧停止按钮中止，不绑 Esc | `web/src/page/mainPage/components/composer/Composer.tsx` | 改输入、发送、停止、命令补全 |
| `ComposerSeat.tsx` | 输入区座位：把输入卡挂在唯一位置 `.appSeat`，按 `sessionId` 重建；写通道退场后不再有接管卡 | `web/src/page/mainPage/components/composer/ComposerSeat.tsx` | 改输入卡的挂载位置或重建时机 |
| `PointerGlow.tsx` | 输入卡的指针跟随辉光：按指针到边缘的距离与角度点亮描边与外发光，只写 CSS 变量；圆角与玻璃底由消费方决定 | `web/src/page/mainPage/components/composer/PointerGlow.tsx` | 改输入卡边框光效 |
| `NumberTween.tsx` | 数值从 0 递增到目标值，rAF 驱动、减少动效时直接落终值 | `web/src/page/mainPage/components/composer/NumberTween.tsx` | 改读数递增 |
| `StatsDock.tsx` | 输入卡底栏：token 胶囊与上下文占用环；浮层 portal 到 body 并 fixed 定位，同时只允许一个浮层展开 | `web/src/page/mainPage/components/composer/StatsDock.tsx` | 改读数胶囊、占用环或它的浮层 |
| `ThinkingPicker.tsx` | 输入卡右侧的思考强度入口：常驻标签显示当前级别，点开就地选择；级别清单来自宿主，切换会写成本机默认 | `web/src/page/mainPage/components/composer/ThinkingPicker.tsx` | 改思考强度入口 |

### dialog/ —— 弹窗

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Modal.tsx` | 居中弹窗的共享表面：遮罩 + 玻璃表面 + 内容骨架（标题 / 副标题 / 内容 / 动作行）；入场由 CSS（`modalIn`）驱动，**关闭立即通知卸载、没有退场动画**；另提供「留场」context | `web/src/page/mainPage/components/dialog/Modal.tsx` | 改所有弹窗共用的表面、骨架或入场 |
| `SettingsDialog.tsx` | 设置弹窗：一组同款卡片（模型配置 / 模型选择 / 我的 Bangumi 账号）+ 一张「回答后推荐追问」开关卡；无可用模型时点「模型选择」只弹提示、不跳转 | `web/src/page/mainPage/components/dialog/SettingsDialog.tsx` | 改设置卡片、图标、入口或追问开关 |
| `SettingList.tsx` | 设置卡片的同款外壳（`SettingList` / `SettingRow`）：图标、标题、行尾放大箭头；另含开关卡片 `SettingToggle`（`role="switch"`） | `web/src/page/mainPage/components/dialog/SettingList.tsx` | 改卡片形态、箭头或开关卡 |
| `Combo.tsx` | 通用下拉（`Combo` / `ComboOption`）：触发器、选项面板、键盘上下、Escape 与点击外部关闭；选项可带右侧小字 | `web/src/page/mainPage/components/dialog/Combo.tsx` | 改下拉交互或选项布局 |
| `SecretInput.tsx` | 带显示切换的密钥输入框：默认 `password`，眼睛按钮切明文 | `web/src/page/mainPage/components/dialog/SecretInput.tsx` | 改密钥输入或显示切换 |
| `ModelDialog.tsx` | 「模型配置」弹窗：选提供方并填写 API Key；本机已保存时回填并可切换可见；底部「自定义」进中转站表单，「清除」删本机密钥；读不到提供方时说明原因并可「重新读取」 | `web/src/page/mainPage/components/dialog/ModelDialog.tsx` | 改密钥填写、回填、提供方下拉、空态或底部动作 |
| `CustomProviderDialog.tsx` | 「自定义提供方」弹窗：新增或编辑中转站；当前选中的是自定义提供方时回填地址、密钥与模型名并可清除；地址只接受 http(s) | `web/src/page/mainPage/components/dialog/CustomProviderDialog.tsx` | 改中转站表单、回填或清除 |
| `ProfileDialog.tsx` | 「我的 Bangumi 账号」弹窗：设置里的容器，只负责标题与关闭（关闭回设置主屏）；表单实体在 `ProfileForm` | `web/src/page/mainPage/components/dialog/ProfileDialog.tsx` | 改本人账号弹窗的容器行为 |
| `ProfileForm.tsx` | 本人账号表单：填写或清除本机保存的 username；有值时底部「打开主页」跳 `bgm.tv/user/{username}`，不做在线校验；保存或清除成功后调用 `onDone`。设置弹窗与主页账号弹窗共用 | `web/src/page/mainPage/components/dialog/ProfileForm.tsx` | 改本人账号表单、主页跳转或清除 |
| `ModelPickerDialog.tsx` | 「模型选择」弹窗：下拉选择可用模型（选项右侧标提供方）；打开时先让宿主刷新一次模型目录；底部「应用」提交 | `web/src/page/mainPage/components/dialog/ModelPickerDialog.tsx` | 改模型下拉、自动刷新或提交 |
| `SessionDialog.tsx` | 已删除：`/sessions` 命令移除后该弹窗没有入口，历史会话改由侧栏列表直接切换 | — | 恢复会话选择弹窗时重建 |

### overlays/ —— 浮层挂载

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `DialogStage.tsx` | 设置弹窗的挂载点与「留场」管理：关闭即卸载（与 `Modal` 的入场动画配合，不等待动画播完） | `web/src/page/mainPage/components/overlays/DialogStage.tsx` | 加第 2 个弹窗；改弹窗挂载或卸载时机 |
| `Toast.tsx` | 一次性提示（toast）：内容来自 store，出现即计时（4 秒），过期由 store 的动作清除 | `web/src/page/mainPage/components/overlays/Toast.tsx` | 改提示形态或停留时间 |

### hero/ —— 首屏

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Hero.tsx` | 首屏引导（空会话）：标题（`WordReveal` 逐词入场）+ 一句能力说明 + 三枚玻璃示例 + 「设置 · 模型与密钥」入口；示例点击由调用方注入 `onPick`，调用方直接发送，不再填草稿 | `web/src/page/mainPage/components/hero/Hero.tsx` | 改空会话首屏 |
| `WordReveal.tsx` | 标题按词拆开逐词淡入上移，错峰间隔由组件常量决定 | `web/src/page/mainPage/components/hero/WordReveal.tsx` | 改首屏标题入场 |

### me/ —— 我的 Bangumi 主页

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `MeView.tsx` | 我的 Bangumi 主页：标题行（账号设置 / 同步最新数据或刷新订阅）、账号卡（真实头像与昵称、在看 / 想看计数、上次同步时间）、在看 / 想看 / 订阅三个页签、收藏行（封面 58px，封面与标题均可点进条目页，整卡悬停抬升，行尾「订阅/已订阅」按钮）、订阅卡片（最新集、字幕组、分辨率、大小、下载 `.torrent` 与复制磁力）；**首屏直接用 `create.ts` 灌入的本地缓存渲染**，没有缓存时才自动拉一次；数据未到时不写「加载中」，渲染 shimmer 骨架屏；未配置账号时换成空状态卡；账号弹窗由本组件用共享 `Modal` + `ProfileForm` 就地挂载，关闭不落到设置主屏；**打开主页不主动刷新**，只有没有数据时才拉一次，之后靠同步/刷新按钮；滚动容器预留滚动条栅栏，页签内容长短不同时标题与卡片不横移 | `web/src/page/mainPage/components/me/MeView.tsx` | 改主页布局、收藏行、订阅卡片、骨架、空状态或主页内的账号弹窗 |

### eval/ —— 测试台

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `EvalDock.tsx` | 测试台浮标：`position: fixed` 的可拖动圆钮（图标是指针仪表盘），拖动用 pointer capture、松手吸附到最近一侧并写本地位置；位移小于阈值算点击，点击开合面板。面板**每次加载都收起**（开合不落盘，只记位置）；几何来自共享 `utils/dockGeometry.ts`（`panelPoint` 决定面板摆浮标另一侧），圆钮用共享 `.dockButton` 类 | `web/src/page/mainPage/components/eval/EvalDock.tsx` | 改浮标交互、拖动手感、吸附、开合默认值或面板定位 |
| `EvalPanel.tsx` | 测试台面板：按**分类**分组列出 49 条对话用例（8 条冒烟 + 15 条组件 + 26 条需求，共享 `BranchMenu`），点一行打开详情弹窗；**不执行、不显示结果**；面板壳用共享 `.dockPanel` / `.dockPanelHead` / `.dockPanelBody` 类 | `web/src/page/mainPage/components/eval/EvalPanel.tsx` | 改用例分组或面板信息密度 |
| `EvalCaseDialog.tsx` | 用例详情弹窗（共享 `Modal`，940 宽，窄屏折单栏）：左栏按轮画「输入 → 思考 → 工具 → 回答」的步骤流水，右栏指标验收与断言；「开始执行」后由宿主新建会话跑真实对话，弹窗每 700ms 轮询 `/api/eval/progress` 逐轮长出结果，关闭弹窗不打断执行 | `web/src/page/mainPage/components/eval/EvalCaseDialog.tsx` | 改执行入口、流程展示或结果呈现 |
| `EvalMetricTable.tsx` | 指标验收表：指标 / 标准 / 本次 / 判定；行来自宿主（标准来自用例预算，实测来自执行结果） | `web/src/page/mainPage/components/eval/EvalMetricTable.tsx` | 改验收表排版或数值格式 |

## 规则

### 技术边界

**1. 滚动容器里的浮层不用卡内绝对定位。**

- **规则**：父级是滚动容器时，浮层只有两条出路——**就地展开**（如 `ThinkingPicker` 的下拉，不脱离文档流）或 **portal 到 body 再 fixed 定位**（`StatsDock.tsx` 的读数浮层、共享 `hoverCard` 的会话行悬停浮窗、`SessionMenu.tsx` 的会话行菜单）。两种都不用「留在卡内 + 绝对定位」。
- **为什么**：输入卡位于 `.scrollBody`（`overflow-y: auto`）内、会话列表在 `.appSidebarScroll`（同样 `overflow-y: auto`）内，卡内绝对定位的浮层会被滚动容器裁掉——列表第一行与最后一行最明显；挂进行内的菜单还会撑高行，把绝对定位的行尾按钮挤出原位。
- **后果**：浮层被裁掉一半且只在特定滚动位置复现；若改用 JS 算坐标，滚动、窗口缩放、字体加载都要各补一次重算。

### 单一真相源

**2. 外壳图标规格只有一处。**

- **规则**：外壳图标统一在 `icons.tsx` 定义（16×16 显示、`fill="none"`、`currentColor`、描边屏幕折算 1.4px）；侧栏与收起态气泡共用它，不各画一套，也不在别处混用 1.2 / 1.3 / 1.5 的线宽。**被两个页面消费的图标进共享层**：折叠钮的分栏 `PanelIcon` 在 `web/src/components/icons/PanelIcon.tsx`，主界面折叠钮、收起气泡与 agent 页共用。
- **为什么**：同一个外壳里的图标规格只有一处，改一次全体生效。
- **后果**：混用线宽会让图标看起来「有的粗有的细」，而且调整规格时必然漏改其中一处。

### 归位与命名

**3. 收起态入口挂在侧栏之外。**

- **规则**：`.appFrame` 上绝对定位的两个气泡（`CollapseBubbles.tsx`）不属于侧栏，也不参与 grid；展开态与收起态各有一份入口，两者永不同时出现。
- **为什么**：抽屉式收起后侧栏宽度归零，挂在侧栏里的入口会随之外滑出窗口，品牌、折叠钮与「开启新对话」都够不着。
- **后果**：收起侧栏后入口不可达，用户只能靠刷新或清空本地状态回到展开态。
