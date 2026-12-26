# styles：主界面皮肤

## 功能介绍

`web/src/page/mainPage/styles/` 是主界面专有的皮肤，由 `web/src/main.tsx` 在令牌层之后、`content.css` 之前按固定顺序引入（顺序契约见 [../../../styles/index.md](../../../styles/index.md) 规则 6）。`fusion.css` 与 `fusion-dialog.css` 排在 `prompts.css` 之后，作为**精修层**最后覆盖主界面与通用弹窗；`meEntry.css` 保留原侧栏入口的顺序，`me.css` 由 MeView 与 NineTools 复用。

九件都只新增或收敛本页前缀类（`.app*` / `.me*`；推荐问题保留 Demo 的 `.ideas` / `.ask` 等类），不覆写共享原语（前缀分区见 [../../../styles/index.md](../../../styles/index.md) 规则 3）；令牌一律取自 `web/src/styles/base/`。

## 索引

按场景找：骨架与会话流看 `frame.css`，输入区看 `composer.css`，会话内提示看 `cards.css`，弹窗看 `modal.css`，推荐问题看 `prompts.css`（见 [../index.md](../index.md) 的「按场景分流」）。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `frame.css` | 页面框架与会话区：`.appFrame` 网格与两列骨架、侧栏各行（含已归档入口与收起箭头）、会话菜单触发器位置、会话头与滚动体、轮次与气泡、轮首头行（`.procHead*`）与过程折叠块、运行状态行（`.runStatus*`）、轮尾（`.turnFoot*` 与用量浮层）、turn 导轨、空会话首屏；末尾含 `prefers-reduced-motion` 降级段。**`.appFrame` 与 `.appConversation` 是两页共用的外壳类，Agent 配置页也挂它们**，改这两个类会同时改两页 | `web/src/page/mainPage/styles/frame.css` | 改两列骨架、侧栏、会话菜单触发器、会话流、轮次 chrome 或首屏形态 |
| `launch.css` | 开屏扫光、沿银粉接缝移动的光带（前后端独立计时）、字标与图标落位（落点、缩放、圆角与阴影由 `--launch-*` 变量从侧栏图标实测传入，落地前 300ms 收成侧栏的样子）、主界面分批入场 | `web/src/page/mainPage/styles/launch.css` | 改开屏动画与时序 |
| `composer.css` | 输入区与浮层：输入卡与 `.appComposerFrame` 玻璃填充、上沿点阵猫娘、发送键、命令弹窗、思考强度菜单、读数浮层 | `web/src/page/mainPage/styles/composer.css` | 改输入卡形态或它的浮层 |
| `cards.css` | 接管会话内提示行 | `web/src/page/mainPage/styles/cards.css` | 改提示行形态 |
| `meEntry.css` | 首屏侧栏导航与我的入口 | `web/src/page/mainPage/styles/meEntry.css` | 调整入口样式 |
| `library.css` | 本地资源工具栏、分组、剧集列表及删除确认清单 | `web/src/page/mainPage/styles/library.css` | 改本地资源布局 |
| `gallery.css` | 成品缩略图统一使用 `--bgm-sunken` 底色和相同倾角，按比例容纳导出画布，入口不显示副标题 | `web/src/page/mainPage/styles/gallery.css` | 改样表、入口列数和悬停反馈 |
| `studio.css` | 四种工具共用的品牌色底纹、工具缩略图、进度和画板，画板使用居中标题、左下角白色片名胶囊和图下题目，内容区不超过 690px 时改为上下布局 | `web/src/page/mainPage/styles/studio.css` | 调整四种工具的编辑页 |
| `forms.css` | 四工具入口布局、共用表格、铅笔编辑、小标题和自适应末行 | `web/src/page/mainPage/styles/forms.css` | 调整填表、增删和编辑样式 |
| `nine.css` | 侧栏工具入口、九宫格卡片、各表格的等比封面与可换行片名、选片弹窗及分页 | `web/src/page/mainPage/styles/nine.css` | 调整工具页、填表和选片布局 |
| `me.css` | 我的 Bangumi 主页皮肤：**白底**页面、标题区与 qBittorrent 状态胶囊、分类导航与滑动下划线、搜索框、海报墙栅格（容器查询 5 / 4 / 3 列）、海报（13px 圆角、悬停放大 1.04 与底部遮罩）、状态行语气色、下载队列（任务行、细进度条、移出按钮的警示悬停与转圈等待态）、右侧抽屉（遮罩、面板过渡、粘底表单操作）、资源详情白底信息区与封面播放入口、单集版本比选、集数导航（鼠标拖动、隐藏滚动条）与筛选栏吸顶、体积排序（规则限定在 `.meDetail`）、订阅表单（分段选择器、字段、匹配预览）、资源基本信息下的 AGE 在线播放状态与候选区域（长标题换行）、骨架与空状态；顶部与抽屉样式排在前、响应式段与 `@container` 段排在末尾；**唯一覆盖共享原语的地方是 `.mePoster .vPoster`（圆角沿用海报）与悬停放大复用 `.vPoster img` 既有 transform 过渡** | `web/src/page/mainPage/styles/me.css` | 改主页、海报墙、下载队列、抽屉或订阅表单形态 |
| `modal.css` | 弹窗遮罩、表面、入场与表单骨架。`.dlgPane` 与内部滚动区隐藏滚动条，保持左右内距对称。下拉定位与表单控件样式由 noir-UI 提供。退场与遮罩连续性由精修层与 `DialogStage` 接管 | `web/src/page/mainPage/styles/modal.css` | 改弹窗表面、入场或表单骨架 |
| `fusion.css` | 主界面精修层：侧栏（固定整栏宽度、抽屉式收展、白底投影、38 高会话行、时间与更多按钮的 CSS 变量互斥、选中背景飞行、置顶归档的移动高亮、固定归档区、收起态胶囊）、会话流（内容列宽、轮次栈间距、等待遮罩、回到最新、气泡、Markdown 15px/1.94 与 01 编号（原生 list-item 计数器跟随 ol 的 start）、过程头行与网格行展开、行内光标、末字高亮、追问胶囊、收尾提示行、错误与工具报错、输入卡与发送键三态、过程胶囊、toast 与图标提示）、首屏与全部关键帧 | `web/src/page/mainPage/styles/fusion.css` | 改主界面视觉、交互动效或过程胶囊外观；先查这里再看 `frame.css` 的基线 |
| `fusion-dialog.css` | 弹窗精修层：遮罩暗色与模糊、23 圆角白面、入场 / 退场、二级页内容淡入（只淡入不位移）、表单错误；表面只过渡透明度与 transform，宽高由 `dialogGeometry` 单独驱动 | `web/src/page/mainPage/styles/fusion-dialog.css` | 改通用弹窗与设置项的外观和动效 |
| `prompts.css` | 推荐问题内联区：问题胶囊、入口操作行、十批测量层、首屏固定高度的叠放网格、active 阶段收起释放、逐题入场动效、矮窗口适配；首屏仍由 `frame.css` / `fusion.css` 提供主体基线 | `web/src/page/mainPage/styles/prompts.css` | 改推荐问题布局、批次动效或首屏固定高度 |

## 规则

- 过程胶囊的文字区允许收缩并裁剪溢出，旧文案绝对定位，不参与目标宽度计算。

- 会话和归档滚动容器各自定位选中背景。移动期间隐藏行底色，时间与更多按钮共用行尾，按顺序切换可见性。

### 单一真相源

**1. 玻璃材质只有一处。**
- **规则**：浮起层的材质（底色 + 模糊）由 `.appGlass`（`web/src/styles/common.css`）一处提供；本页的 `.modalSurface`（弹窗表面）与收起态气泡只管几何、描边与定位，不再自己写底色或模糊。材质需要放在子层时，也只在 `.appGlass` 那一层调整。
- **为什么**：四个弹窗与两个气泡共用同一份材质，改材质不必翻多个文件，也不会漏。
- **后果**：在 `.modalSurface` 里再写一遍底色或模糊，会与 `.appGlass` 双重叠加（表现为比设计更暗、模糊更重），且下次改材质时这一处必然被漏掉。

### 改动联动

**2. 主界面外观改动先落在精修层，不改共享原语。**
- **规则**：主界面与通用弹窗的颜色、间距、圆角、控件状态与动效统一写在 `fusion.css` / `fusion-dialog.css`；`frame.css` / `composer.css` / `modal.css` 保持骨架与基线，不在两处各写一份同义规则。推荐问题皮肤单独收在 `prompts.css`（排在精修层之前），改它时不要复制到其它皮肤文件。改共享层（`.appGlass`、`.appCard`、令牌）时先确认其它页面是否共用。
- **为什么**：参考实现本身就是一层覆盖样式；把精修集中在一层，才能保证「改一处全体生效」，也避免同一属性在两份文件里互相压制。
- **后果**：分散修改会让下一次调整只落到其中一处，表现为同一个按钮在两个入口颜色或动效不同，且很难从文件名判断哪一份生效。

**3. 开屏落点不写死像素。**
- **规则**：`launch.css` 里飞行的落点、缩放、圆角与阴影全部取自 `LaunchFrame` 挂在 `.appLaunch` 上的 `--launch-*` 变量；这些值在挂载时从 `.appBrandIcon` 的 `getBoundingClientRect()` 与 `getComputedStyle` 实测得到。改侧栏品牌区的外边距、图标尺寸或投影时只改侧栏那一处，不回头补开屏的数字。
- **为什么**：开屏是 `position: fixed` 的独立层，侧栏是流式布局，两边几何没有共同来源；写死一份等于复制真相，侧栏一改落地就跳变。
- **后果**：交接瞬间出现位置、尺寸、圆角或阴影突变，而且只出现在首屏前两秒，回归与截图都很难盯住。

Sidebar 负责投影和位移，frame.css 同步栅格列宽与侧栏过渡，fusion.css 调整会话栏层级和内距。
