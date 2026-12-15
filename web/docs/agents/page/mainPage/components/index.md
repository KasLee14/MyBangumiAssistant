# components：主界面可视组件

## 功能介绍

`web/src/page/mainPage/components/` 是主界面**页面专有**的可视组件，按功能模块分七个子目录：`shell/`（外壳）、`composer/`（输入区）、`dialog/`（弹窗）、`overlays/`（浮层挂载）、`hero/`（首屏）、`me/`（我的 Bangumi 主页）、`eval/`（测试台）。

判据是「只被主界面消费」——被两个及以上页面消费的组件在 `web/src/components/`（见 [../../../components/index.md](../../../components/index.md)）。本页的容器组件从 store 取数，展示组件 props 驱动（见 [../index.md](../index.md) 规则 1）。

## 索引

按场景找：改哪一块就只读该子目录的表（见 [../index.md](../index.md) 的「按场景分流」）。

### shell/ —— 外壳

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Shell.tsx` | 主界面外壳：MeView 在打开时按需加载，加载期保留侧栏与状态提示。**唯一的装配点**；从 store 取数、按槽位交给组件，业务逻辑只收在「首屏入口与追问胶囊共用的发送回调」与「三种收尾行」两处：会话打开失败优先、其次消息未送达、最后连接中断（重连中 / 已断开），三者的重试分别走重开会话、重发原文与重建事件流；`me.open` 为真时主区域换成 `MeView`，否则渲染聊天 `Stage` | `web/src/page/mainPage/components/shell/Shell.tsx` | 改两列骨架的槽位组合、收尾行优先级或重试入口；加一个新的界面区域 |
| `LaunchFrame.tsx` | 从首页启动时播放一次 2.2 秒开屏，主界面同步挂载，过渡时禁用底层交互；图标飞向侧栏标题，落点、缩放、圆角与投影在挂载时从侧栏图标实测（`--launch-*` 变量），侧栏布局变了也不用补开屏的数字。点击或 Esc 跳过，减少动态效果时直接进入 | `web/src/page/mainPage/components/shell/LaunchFrame.tsx` | 改启动时机、落点测量或跳过行为 |
| `Brand.tsx` | 开屏与侧栏共用的图标和字标 | `web/src/page/mainPage/components/shell/Brand.tsx` | 改品牌内容 |
| `Sidebar.tsx` | 侧栏：品牌（静态标识，不带页面入口）· 双行标题与实时连接状态 · 折叠钮 / 开启新对话 / **「我的 Bangumi」导航行（位于新对话与会话列表之间，打开主页并取消会话高亮）** / 分组会话列表 / **固定在列表下方、底栏上方的「已归档」区块** / 底部入口行（只有设置入口）。列表与归档各自独立滚动；点会话行当场高亮（乐观选中，`ui.pendingSessionId` 优先于 `stream.sessionId`），并记下旧选中行位置交给 `useSelectionFlight` 播一段粉色底飞移动画；置顶、取消置顶、归档、恢复由 `useSortFlip` 按 `offsetTop` 做 FLIP，跨列表时按变更前滚动位置生成横移淡出副本，动画被中断时由延时清理收回临时标记；会话行悬停时行尾时间淡出、更多按钮淡入，菜单打开或键盘聚焦期间保持按钮可见，触摸设备只显示按钮，重复点击或锚点滚出列表时关闭菜单；「已归档」计数常驻，展开用网格行过渡；点会话或开启新对话会先关闭主页；草稿会话（`blank`）不进列表，`useSortFlip` 的结构版本按可见行派生，首条消息发出后新行按 FLIP 入场；会话行复用右侧 HoverCard 显示全名和时间，菜单打开或排序期间隐藏。会话和归档列表隐藏滚动条并保留滚动 | `web/src/page/mainPage/components/shell/Sidebar.tsx` | 改侧栏任一行、会话分组、归档区块、选中/排序动画或菜单开合 |
| `useSidebarMotion.ts` | 侧栏动效：`useSelectionFlight` 在点击前后记录旧行矩形，切换后在目标行上放一块与行同尺寸的粉色背景并从旧位置滑到新位置，飞行期间行自身不画底色、结束后同帧恢复；`useSortFlip` 只在 `version`（可见行结构：分组与行 id、置顶 / 归档）变化时重排一次，用 `offsetTop` 比较避免动画中的 transform 影响测量，新行淡入上移、已有行按位移 tween，跨面板时生成 `.navFlight` 副本飞向目标并淡出，同时给行加临时标记、用延时兜底清理 | `web/src/page/mainPage/components/shell/useSidebarMotion.ts` | 改选中背景飞行、置顶归档的布局过渡或中断清理 |
| `SessionRow.tsx` | 会话行：`.appNavItem` 容器 + 标题 / 时间行 + 行尾「···」按钮；行高 38、圆角 10、标题单行省略，时间与按钮靠 CSS 变量互斥；不挂入场动画，位置变化全部交给 FLIP | `web/src/page/mainPage/components/shell/SessionRow.tsx` | 改单行会话的标题、时间或更多按钮 |
| `SessionMenu.tsx` | 会话行的更多菜单浮窗：portal 到 body 后 fixed 定位在触发按钮旁（右侧放不下就翻到左侧、上下同理），含「置顶 / 取消置顶」与「归档 / 取消归档」；打开时聚焦第一项，`closing` 期间加 `data-leaving` 播放退场，开合与回调由侧栏给 | `web/src/page/mainPage/components/shell/SessionMenu.tsx` | 改菜单项、定位、开合或浮窗样式 |
| `CollapseBubbles.tsx` | 收起态左上角两个独立胶囊：「展开侧栏」与「开启新对话」；不带品牌 Logo、不是常驻窄图标栏，绝对定位在 `.appFrame` 上、只在收起态可见，展开完成后延迟淡出 | `web/src/page/mainPage/components/shell/CollapseBubbles.tsx` | 改收起态入口 |
| `icons.tsx` | 外壳图标（侧栏与收起态气泡共用）：16×16、`currentColor`、屏幕折算 1.4px；含新建会话、「我的 Bangumi」人形、置顶上箭头、归档收纳盒、更多三点、工具管理扳手与设置齿轮共七枚；折叠钮的分栏图标已移到共享层 `web/src/components/icons/PanelIcon.tsx`（agent 页也用） | `web/src/page/mainPage/components/shell/icons.tsx` | 改外壳图标；加一枚新图标 |

### composer/ —— 输入区

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Composer.tsx` | 输入卡 + 命令候选：优先使用 CSS field-sizing 随内容增高，不支持时才由 JS 读取 scrollHeight；卡片由 `PointerGlow` 提供底色与指针跟随辉光；草稿在 store 中按会话保存；提交、中文输入法组合期回车、发送 / 停止图标状态（不可发送 / 可以发送 / 正在发送 / 正在生成 / 正在停止）都在这里；提交时把输入框首行文字位置（或命令项位置）记进 `utils/sendOrigin` 供回显气泡做位移；失败时恢复草稿、重新聚焦并让输入框轻抖一下；连接中断时输入框仍可编辑、发送禁用并提示正在重连；进行中只由右侧停止按钮中止，不绑 Esc | `web/src/page/mainPage/components/composer/Composer.tsx` | 改输入、发送、停止、命令补全或发送反馈 |
| `ActivityChip.tsx` | 过程胶囊：挂在输入卡左上方的同一实例上，按真实工具与帧状态给阶段文案（正在发送 / 理解问题 / 查询动画条目 / 读取条目详情 / 获取用户收藏 / 查询短评 / 整理结果 / 生成回答 / 正在停止 / 已完成 · N 秒 / 已停止 / 部分结果已返回 / 消息未送达），宽度用 WAAPI 过渡、新旧文案上下互换、三条动态线在完成时切换成对勾，停止与出错时立即给结论；点击可展开对应轮次的过程区，展开状态读 `ui.processOpen`，不自行改写；完成后停留约 1.9 秒、停止与部分结果约 3.3 秒后淡出 | `web/src/page/mainPage/components/composer/ActivityChip.tsx` | 改阶段文案、胶囊外观、停留时长或展开行为 |
| `ComposerSeat.tsx` | 输入区座位：把输入卡挂在唯一位置 `.appSeat`，按 `sessionId` 重建；写通道退场后不再有接管卡 | `web/src/page/mainPage/components/composer/ComposerSeat.tsx` | 改输入卡的挂载位置或重建时机 |
| `PointerGlow.tsx` | 输入卡的指针跟随辉光：按指针到边缘的距离与角度点亮描边与外发光，只写 CSS 变量；圆角与玻璃底由消费方决定 | `web/src/page/mainPage/components/composer/PointerGlow.tsx` | 改输入卡边框光效 |
| `NumberTween.tsx` | 数值从 0 递增到目标值，rAF 驱动、减少动效时直接落终值 | `web/src/page/mainPage/components/composer/NumberTween.tsx` | 改读数递增 |
| `StatsDock.tsx` | 输入卡底栏：token 胶囊、请求和工具次数、主对话预估费用与上下文占用环；浮层 portal 到 body 并 fixed 定位，同时只允许一个浮层展开 | `web/src/page/mainPage/components/composer/StatsDock.tsx` | 改读数胶囊、占用环或它的浮层 |
| `ThinkingPicker.tsx` | 输入卡右侧的思考强度入口：常驻标签显示当前级别，点开就地选择；级别清单来自宿主，菜单使用实色背景，切换写入本机默认，模型及思考强度切换成功时静默，失败仍提示 | `web/src/page/mainPage/components/composer/ThinkingPicker.tsx` | 改思考强度入口 |

### dialog/ —— 弹窗

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Modal.tsx` | 居中弹窗的共享表面：内容骨架（标题 / 副标题 / 内容 / 动作行）＋ Esc 关闭；由 `InlineDialogContext` 决定自己画不画遮罩——设置与评估用例由 `DialogStage` 统一提供一层连续的遮罩，主页面板之外（如主页账号弹窗）仍自己包遮罩，且非 inline 的遮罩用 portal 挂到 `body`（内容区的入场动画会创建包含块，就地挂载会把遮罩裁成内容区大小）；**不参与退场调度** | `web/src/page/mainPage/components/dialog/Modal.tsx` | 改所有弹窗共用的表面、骨架、遮罩挂载点或 Esc 行为 |
| `SettingsDialog.tsx` | 设置弹窗：一组同款卡片（模型配置 / 模型选择 / 我的 Bangumi 账号 / 下载设置）+ 一张「回答后推荐追问」开关卡；无可用模型时点「模型选择」只弹提示、不跳转 | `web/src/page/mainPage/components/dialog/SettingsDialog.tsx` | 改设置卡片、图标、入口或追问开关 |
| `DownloadSettingsDialog.tsx` / `DownloadSettings.css` | 「下载设置」弹窗：qBittorrent 地址、用户名、密码、下载根目录、分类、自动检查间隔与启动检查；测试连接与保存；密码只显示「已保存」占位。**未读到数据时先出同结构的骨架屏**（标题 / 关闭按钮 / 连接行 / 各字段 / 两个开关 / 说明 / 按钮全部按最终布局占位，`inert` 不可操作，不带默认值），失败在同一骨架尺寸上盖重试层，缓存命中直接出真实表单；骨架与表单共用一组尺寸，换入时不触发外框二次变形 | `web/src/page/mainPage/components/dialog/DownloadSettingsDialog.tsx` | 改下载设置表单、连接状态、自动检查配置或加载骨架 |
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
| `DialogStage.tsx` | 设置与评估用例弹窗分别按需加载，挂载点保持不变。**遮罩由它单独持有**，在设置二级页之间切换时保持连续；关闭时先给遮罩加 `data-leaving` 播 190ms 退场再卸载；`data-entered` 之后换屏不再重播表面入场；尺寸过渡交给 `dialogGeometry`（见下行），不再在提交期自己测量 | `web/src/page/mainPage/components/overlays/DialogStage.tsx` | 加第 2 个弹窗；改遮罩、退场或宽高过渡 |
| `dialogGeometry.ts` | 弹窗几何：`useDialogGeometry` 用 `MutationObserver` 盯住表面内容替换、用 `resize` 兜住视口变化，按 `offset`/computed 布局尺寸从「当前可见尺寸」过渡到目标尺寸（295ms、`cubic-bezier(.32,0,.18,1)`）；打断时先取当前动画的真实尺寸再重启，关闭即取消并清缓存 | `web/src/page/mainPage/components/overlays/dialogGeometry.ts` | 改弹窗尺寸过渡、打断或退化策略 |
| `Toast.tsx` | 页面中央的一次性提示（toast）：内容来自 `ui.notice`，普通提示 4 秒、带撤销入口的 5.8 秒后自动清除；撤销由 `actions.undoNotice()` 还原对应的置顶 / 归档，连续操作只保留最新一条，不堆叠 | `web/src/page/mainPage/components/overlays/Toast.tsx` | 改提示形态、撤销入口或停留时间 |

### hero/ —— 首屏

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `Hero.tsx` | 首屏引导（空会话）：标题（`WordReveal` 逐词入场）+ 一句能力说明 + 三枚白色轻阴影示例 + 「设置 · 模型与密钥」入口；示例点击时把按钮位置记进 `utils/sendOrigin`（带当前会话 id），由调用方直接发送，用户气泡从示例胶囊的位置飞出 | `web/src/page/mainPage/components/hero/Hero.tsx` | 改空会话首屏 |
| `WordReveal.tsx` | 标题按词拆开逐词淡入上移，错峰间隔由组件常量决定 | `web/src/page/mainPage/components/hero/WordReveal.tsx` | 改首屏标题入场 |

### me/ —— 我的 Bangumi 主页

海报墙 + 右侧抽屉两个视觉主体：内容是封面与标题，操作挂在每张海报的状态行上；资源详情、订阅规则与选择番剧三屏都走同一个抽屉栈。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `MeView.tsx` | 主页**容器**：读 store、合成海报墙（`libraryTiles` / `subscriptionTiles`）、维护分类 `doing/wish/subs/queue`、搜索、下载筛选与抽屉屏栈；标题区与分类栏交给子组件，抽屉内容按屏渲染。抽屉是「屏栈」——详情 → 订阅设置、选择番剧 → 详情，返回键退栈；`onExited` 清空屏栈，保证退场动画期间内容不闪空；资源列表按 bgmId 就地缓存一次（`loadResource`），切屏不重复请求；详情以 `bgmId` 重建以清空筛选、选集与排序；有未结束任务时每 4 秒静默轮询 `/api/downloads`；账号弹窗用共享 `Modal` + `ProfileForm` 就地挂载；**AGE 控制器随抽屉生命周期挂载**，打开/关闭抽屉、切换条目、进入订阅设置或打开设置弹窗时调用 `invalidate()`，卸载时 `dispose()` | `web/src/page/mainPage/components/me/MeView.tsx` | 改主页装配、屏栈、搜索/筛选、轮询、AGE 生命周期或账号入口 |
| `MeHeader.tsx` | 标题区：`我的 Bangumi`、最近同步时间、刷新钮、分隔线、**qBittorrent 状态胶囊**（圆点 + 文字 + 设置图标；`connected/failed/idle/off` 四态，未配置与未检测都是中性色）、头像钮；头像加载失败回退首字 | `web/src/page/mainPage/components/me/MeHeader.tsx` | 改标题区、下载器状态胶囊或头像 |
| `MeTabs.tsx` | 分类导航：四个分类与计数、当前分类的主题色文字、**用 CSS 变量定位的滑动下划线**（`ResizeObserver` 跟随侧栏展开/收起重测）、右侧搜索框（可清空，隐藏浏览器自带清空钮） | `web/src/page/mainPage/components/me/MeTabs.tsx` | 改分类、计数、下划线或搜索框 |
| `MePosterCard.tsx` | 单张海报：列表前五张立即请求，其余由共享 IntersectionObserver 在接近视口时挂载，支持 scrollMargin 的浏览器提前 360px 预取，已挂载图片保留；封面（复用共享 `Poster`，悬停放大 1.04 与底部遮罩「查看资源」）、标题（单行省略，`title` 给全名）、状态行（任务优先：集数 + 状态 + 实时百分比，否则年份或「更新至第 N 集」）与订阅钮（`订阅 / 已订阅 / 自动`）；窄到 154px 时隐藏状态图标 | `web/src/page/mainPage/components/me/MePosterCard.tsx` | 改单张海报的封面、状态行或订阅钮 |
| `MeQueue.tsx` | 下载分类：四个筛选（全部 / 进行中 / 失败 / 已完成，含计数）、「添加下载」、未配置与连接失败两条就地提示（后者带「重试 / 检查设置」）、空状态；把 `task:` 与 `remove:` 两个忙碌键分发给任务行 | `web/src/page/mainPage/components/me/MeQueue.tsx` | 改下载筛选、队列头部或提示 |
| `MeTaskRow.tsx` | 一条任务：封面 + 番剧名 + 集数 + 字幕组/分辨率/体积、状态与细进度条（下载中主题色、暂停灰、完成绿）、按状态给暂停/继续/重试/查看保存目录，行尾固定一个移出按钮；暂停/继续/重试与移出在请求期间立即把图标换成旋转的加载图标并禁用；移出先弹共享 `Modal` 确认——只有「取消 / 删除」两个按钮，另有一个「同时删除本地文件」勾选项（未完成默认勾选、已完成默认不勾），删除按钮按勾选结果删任务与文件；行内只留错误，不再显示保存路径 | `web/src/page/mainPage/components/me/MeTaskRow.tsx` | 改任务行信息层级、任务操作或移出确认 |
| `MeSheet.tsx` | 右侧抽屉壳：`position: fixed` 遮罩 + 面板（宽 495px，窄屏近满屏）、进退场过渡、Esc 退栈、焦点锁在面板内并在关闭后还给触发元素 | `web/src/page/mainPage/components/me/MeSheet.tsx` | 改抽屉出场、宽度、焦点或 Esc 行为 |
| `MeResourcePanel.tsx` | 番剧资源详情：白底信息区（左侧竖封面是唯一播放入口，底部压深色渐变与播放图标文案；右侧年份行放 Bangumi 条目外链与箭头，中间单标题，底部珊瑚订阅与浅灰检查更新）、订阅摘要、AGE 区域、可用资源计数与清空筛选、字幕组/分辨率筛选、集数导航与当前集吸顶、集数导航支持鼠标按住横向拖动且不显示滚动条、默认排序/体积升序切换、只渲染选中集的全部版本（复用 `MeReleaseRow`，不再折叠），未收录 / 无发布 / 筛选为空 / 读取失败各有说明；筛选后集数与版本数来自实际数据，选集状态保留仍存在的 key、淘汰后落到首个可用集，清空筛选不回跳旧选择；在线播放不依赖下载器配置、订阅或资源加载状态，无图或坏图仍可播放 | `web/src/page/mainPage/components/me/MeResourcePanel.tsx` | 改资源详情信息区、筛选、选集、排序、空状态或 AGE 入口位置 |
| `MeAgePanel.tsx`（共享） | AGE 状态展示：匹配中可取消；候选显示真实标题、可信年份/类型与同名 ID，可改词搜索、收起、在 AGE 搜索；空结果显示「未找到对应番剧，试试其他名称。」；失败按超时、访问限制、网络、解析给简短反馈并可重试；已解析显示打开结果、详情页选集提示、被拦截时的手动链接与「重新匹配」；我的页与正文资源卡共用 | `web/src/components/me/MeAgePanel.tsx` | 改 AGE 候选、错误、成功态或收起交互 |
| `MeReleaseRow.tsx` | 一条资源：字幕组 + 小号分辨率、字幕类型与体积、复制磁力、下载或当前任务状态（失败给重试）；详情里隐藏重复集号占位，下载浅粉、暂停琥珀、进行中蓝色进度、完成绿色，按钮在提交期间显示「添加中…」并禁用，行身份按 `releaseId` 区分 | `web/src/page/mainPage/components/me/MeReleaseRow.tsx` | 改资源行或下载按钮状态 |
| `MeSubscribePanel.tsx` | 订阅表单：番剧小封面与已发布集数、仅订阅/自动下载分段、自动下载才展开的字幕组/分辨率/字幕类型/保存目录/下载范围/起始集/关键词、**防抖且带序号防竞态的匹配预览**（命中数、本次新增数、跳过数、样例按集去重）、取消订阅二次确认；底部粘底操作按状态显示订阅/保存/保存并检查 | `web/src/page/mainPage/components/me/MeSubscribePanel.tsx` | 改订阅规则、预览或底部操作 |
| `MeChoosePanel.tsx` | 选择番剧：收藏与订阅合并后的列表，点一行进入资源详情 | `web/src/page/mainPage/components/me/MeChoosePanel.tsx` | 改添加下载的选片列表 |
| `MeIcons.tsx`（共享） | 线性图标集（下载、暂停、重试、检查、时钟、警示、加号、箭头、关闭、调节、同步、搜索、目录、链接、铃铛、服务器、加载、移出、外链），24 viewBox、`currentColor`；我的页、资源卡与设置弹窗共用 | `web/src/components/icons/MeIcons.tsx` | 加一枚共享图标 |

### eval/ —— 测试台

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `EvalDock.tsx` | 测试台浮标常驻，面板展开时才加载。`position: fixed` 的可拖动圆钮（图标是指针仪表盘），拖动用 pointer capture、松手吸附到最近一侧并写本地位置；位移小于阈值算点击，点击开合面板。面板**每次加载都收起**（开合不落盘，只记位置）；几何来自共享 `utils/dockGeometry.ts`（`panelPoint` 决定面板摆浮标另一侧），圆钮用共享 `.dockButton` 类 | `web/src/page/mainPage/components/eval/EvalDock.tsx` | 改浮标交互、拖动手感、吸附、开合默认值或面板定位 |
| `EvalPanel.tsx` | 测试台面板：按**分类**分组列出 49 条对话用例（8 条冒烟 + 15 条组件 + 26 条需求，共享 `BranchMenu`），点一行打开详情弹窗；**不执行、不显示结果**；面板壳用共享 `.dockPanel` / `.dockPanelHead` / `.dockPanelBody` 类 | `web/src/page/mainPage/components/eval/EvalPanel.tsx` | 改用例分组或面板信息密度 |
| `EvalCaseDialog.tsx` | 用例详情弹窗（共享 `Modal`，940 宽，窄屏折单栏）：左栏按轮画「输入 → 思考 → 工具 → 回答」的步骤流水，右栏指标验收与断言；「开始执行」后由宿主新建会话跑真实对话，弹窗每 700ms 轮询 `/api/eval/progress` 逐轮长出结果，关闭弹窗不打断执行 | `web/src/page/mainPage/components/eval/EvalCaseDialog.tsx` | 改执行入口、流程展示或结果呈现 |
| `EvalMetricTable.tsx` | 指标验收表：指标 / 标准 / 本次 / 判定；行来自宿主（标准来自用例预算，实测来自执行结果） | `web/src/page/mainPage/components/eval/EvalMetricTable.tsx` | 改验收表排版或数值格式 |

## 规则

- 过程胶囊在新文案和展开箭头提交后测量自然宽度。连续切换时先读当前动画宽度，再取消旧动画并从该宽度过渡。

- AGE 在线播放状态由 `MeView` 或正文资源卡各自的控制器独立维护，不占用下载资源的加载或错误状态；收起 AGE 区域不重置资源筛选、选集与排序；关闭抽屉、切换条目、进入订阅设置或打开设置弹窗时失效旧请求并清理等待页；外跳前 `ageTarget` 再校验来源、路径与条目 ID。

- 下载任务搜索与状态筛选叠加，切换分类清空搜索。抽屉打开下载设置时保留表单并暂停抽屉键盘交互。首次读取设置失败应展示重试，连接参数改变后旧检测结果失效。资源重试与任务行共用忙碌状态，订阅预览只展示当前规则的结果。移出必须经确认弹窗，弹窗只有「取消 / 删除」两个按钮，是否删文件由「同时删除本地文件」勾选项决定（未完成默认勾选、已完成默认不勾）。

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

- **规则**：`.appFrame` 上绝对定位的两个胶囊（`CollapseBubbles.tsx`）不属于侧栏，也不参与 grid；展开态与收起态各有一份入口，两者永不同时出现。
- **为什么**：抽屉式收起后侧栏宽度归零，挂在侧栏里的入口会随之外滑出窗口，品牌、折叠钮与「开启新对话」都够不着。
- **后果**：收起侧栏后入口不可达，用户只能靠刷新或清空本地状态回到展开态。

### 反馈与进度

**4. 处理进度只由输入框上方的过程胶囊承担。**

- **规则**：流式期的阶段文案、动态线条、完成 / 停止 / 错误与耗时都画在 `ActivityChip` 里，且始终是同一个实例（同一会话内不重建）；轮次头行在运行中默认收起，详细过程由胶囊点击展开；不用右下角任务卡、顶部横幅或多条 toast 代替。
- **为什么**：进度与输入区同属一个视线落点，位置随输入框自动跟随；单实例才能让文案上下互换与宽度变化连续，重建会打断动画并闪烁。
- **后果**：换成多条 toast 或每帧重建节点，会出现提示堆叠、位置漂移与闪烁，用户也无法从一处判断本轮到底在做什么。

**5. 归档区块固定在列表之外。**

- **规则**：`.appSidebarScroll` 只装普通会话；「已归档」区块是它的兄弟、在底栏之上，计数常驻（没有归档也显示 0），展开内容自己滚动；普通列表只占剩余高度。
- **为什么**：会话多时列表要独立滚动，但归档是入口而不是列表尾部的一条内容；跟着列表滚走会让用户找不到入口，也看不到数量。
- **后果**：列表越长，归档入口越难触达；展开归档还会把普通列表挤到需要二次滚动的位置。
