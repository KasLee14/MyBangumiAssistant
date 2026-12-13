# test：测试页

## 功能介绍

`/test` 是**开发期的测试页**，四个视图用侧栏顶部的胶囊切换，共用同一套外壳（左侧栏 + 主区）：

- **模板**（`?tab=template`）：左侧按 4 组列出 12 个模板；主区是主界面同款聊天流（底部带同款输入卡，仅预览不发送），按当前模板渲染示例参数；右侧的「参数」页按接口 schema 顺序平铺字段：标量与枚举给输入框或下拉框，对象与数组给可格式化的 JSON 框，必填标星、可选字段用右侧复选框控制是否传入，每行都能折叠。初始值取 `template-samples.ts`，指定 `?templateCase=<key>` 时取 `template-cases.ts` 的用例参数。切到「视觉用例」可以预览宿主按 `template-<模板 id>@<key>` 登记的用例。
- **组件**（`?tab=lab`）：左侧按分组列出 18 种 `result.kind`；主区聊天流渲染该种类的组件预览；右侧的「参数」页顶部提供边界状态下拉框和循环切换按钮，下面按 `ToolResultMap[kind]` 生成与模板共用的平铺表单。「视觉用例」页按 `kind` 列出当前组件的用例，排除自检。`?tab=lab&kind=subject_search&case=empty` 可直接定位种类与边界状态。
- **用例弹窗**：从任一工作台用例页的「对比」打开，**一张审计式用例卡**。头部是等宽用例 ID 与结论圆点、大标题、`场景：用例` chip 与结论徽标；视觉回归面板并排展示基准图、本次截图与差异图（每张图白框居中、下方标尺寸、点击看原图；差异图有变化处标红、底色压暗，一处差异都没有时是原亮度的灰度基准图），下面一行差异像素、占比与阈值 chip；断言面板逐条给圆形勾 / 叉徽与「说明、选择器 → 期望、实测」，失败行淡红底、整块描红，末尾是可折叠步骤。底部动作条：复制用例 ID、批准说明、批准为基线、再跑一次。点遮罩、按 Esc 或点右上角关闭。只显示本次打开后的结果，刷新即清空。
- **记录**（`?tab=records`）：每次「跑全部用例」结束后宿主落一份记录，左侧栏按时间倒序列出记录（条数、通过与失败数、耗时），主区按模板与组件给每个分组一行小计（名称、每条用例一个色块、条数与失败数），点小计进该组的用例列表（状态、标题、场景、状态词、耗时），点行尾「详情」打开同一个用例弹窗。`?tab=records&record=<id>&group=<key>` 可直接落到某份记录的某个分组；不传记录时自动选最新一份。

- **回归**（`?tab=regression`）：侧栏分「回归用例」（组件用例、模板交互、用户流程）与「分析与报告」（覆盖矩阵、执行记录）两组，底部固定全量回归入口。组件用例按业务组件聚合，样本回放与真实请求是筛选条件；模板交互按模板聚合；用户流程各自成组。每条用例带一张场景示例图，点开是左右分栏详情：左侧场景示例，右侧验证步骤、失败原因与实际结果、输入参数。单条、分组和当前列表运行只刷新状态；只有全量回归会在宿主落一份批次报告，执行记录只列报告。`suite=component|mock|flow|matrix|history`，`target` 可只看某个业务组件或模板（工作台的「业务回归 / 交互回归」入口用）；旧链接的 `replay` / `live` 归到组件用例、`coverage` 归到覆盖矩阵。报告弹窗给通过率、总数、通过与失败阻塞数、五类执行情况，默认只看未通过项，历史报告只读。
- 模板参数页提供交互入口。组件默认使用本地样本，可以编辑或通过「发起真实请求」调用预设工具。失败保留原预览并标明错误。模拟边界与真实数据来源分别标记。流程会使用当前模型，产生调用成本，执行后释放独立内存会话。
- 覆盖矩阵在页面里由回归目录现算：业务组件维度看样本回放、真实请求、视觉用例与用户流程（流程与组件的对应读根目录 `regression.profile.json`），模板维度看视觉用例与模板交互；按登记数量统计，可只看空项所在行，点数量看关联用例。未单独分组的顶层参数、零条视觉登记、没有端到端流程和未执行是四种不同状态，矩阵只报登记数量，不用历史通过代替本次验证。视觉工作台的「跑全部用例」只包含视觉目录。

两个工作台的「视觉用例」页用分段色条展示每条用例的状态，可筛选全部、通过、失败与待跑。组件用例按宿主声明的场景分组；模板用例按用例表里的 `group` 分组，取值是这条用例主变的顶层 prop（`layout`、`items`、`footer` 等），没改 props 的基准用例归「基准」，组序按接口 schema 的字段顺序、基准组在前。分组头和参数面板的字段行共用同一个折叠组件（箭头、标题、右侧计数/动作），点标题即可收起或展开；**分组默认收起**，标题字体两端一致。点击行切换主区预览，行尾可以运行单条或打开对比弹窗。底部「运行本组」执行当前模板或组件的所有用例，「仅跑未通过」只执行已有失败结果的条目，「跑全部用例」覆盖所有组。筛选只影响显示范围。

两个工作台的右侧面板都能在页签行最右收起，收起时列宽过渡到 0、面板整体右移滑出（与左侧侧栏收起同一套手感），主区右上角出现同款玻璃气泡「参数」，点它展开。主区不再渲染标题、种类与状态行，当前条目靠左侧列表高亮识别。

侧栏顶部是视图胶囊（`Segment` 的 `sm` 档，三个两字视图挤在一排），下面用一条发丝线隔开该视图自己的列表：模板是模板列表，组件是种类列表，记录是记录清单。外壳（白底、边缘投影、可收起）与 agent 页同款。

执行、截图、像素比对与基线读写都在宿主（`bangumi/src/utils/web/visual/`），页面只发起请求并轮询进度。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：侧栏四个视图胶囊、模板与组件状态、测试记录、用例弹窗与轮询；外壳复用 `.appFrame` / `.appConversation` | `web/src/page/test/index.tsx` | 改页面骨架、视图切换、记录选择、弹窗或执行流程 |
| `components/Regression.tsx` | 回归页装配：读目录、最近结果与批次报告，跑选中用例，串起用例面板、矩阵、记录与两个弹窗 | `web/src/page/test/components/Regression.tsx` | 改回归页骨架、数据刷新或执行入口 |
| `components/regression/RegressionNav.tsx` | 回归侧栏：回归用例/分析与报告分区、条数、底部全量入口与进度 | `web/src/page/test/components/regression/RegressionNav.tsx` | 改侧栏分区或全量入口 |
| `components/regression/CaseBoard.tsx` | 用例面板：按业务组件、模板或流程分组，场景卡、筛选与批量执行 | `web/src/page/test/components/regression/CaseBoard.tsx` | 改用例分组、筛选或场景卡 |
| `components/regression/CaseDetail.tsx` | 用例详情：左场景示例，右验证步骤、失败原因、期望实际与输入参数 | `web/src/page/test/components/regression/CaseDetail.tsx` | 改用例详情分栏 |
| `components/regression/CoverageMatrix.tsx` | 覆盖矩阵：业务组件与模板两个维度、空项筛选、点数量看关联用例 | `web/src/page/test/components/regression/CoverageMatrix.tsx` | 改矩阵维度或统计口径 |
| `components/regression/RunRecords.tsx` | 执行记录：全量回归批次表（结果、通过率、失败、阻塞、耗时、报告） | `web/src/page/test/components/regression/RunRecords.tsx` | 改执行记录表 |
| `components/regression/ReportDialog.tsx` | 全量报告：通过率、五类执行情况、未通过明细与历史快照入口 | `web/src/page/test/components/regression/ReportDialog.tsx` | 改报告内容或筛选 |
| `components/regression/parts.tsx` | 共用小组件：状态徽标、状态点、逐条色条与弹窗外壳 | `web/src/page/test/components/regression/parts.tsx` | 改状态样式或弹窗外壳 |
| `utils/regression.ts` | 用例派生：品类与状态文案、分组、卡片标题、时间与耗时文案 | `web/src/page/test/utils/regression.ts` | 改状态口径或分组显示 |
| `utils/regressionData.ts` | 回归取数与全量执行状态：目录缓存、批次报告、进度轮询、单次执行 | `web/src/page/test/utils/regressionData.ts` | 改取数、缓存或执行状态 |
| `styles/regression.css` | 回归页皮肤：侧栏分区、场景卡、详情分栏、矩阵、记录与窄屏布局 | `web/src/page/test/styles/regression.css` | 改回归页样式 |
| `components/LabStream.tsx` | 两个工作台共用的聊天流外壳：预览区与底部输入卡；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`；不再渲染标题与种类行 | `web/src/page/test/components/LabStream.tsx` | 改聊天流布局或输入卡 |
| `components/LabWorkbench.tsx` | 组件工作台主区：把当前种类与载荷交给 `LabPreview` | `web/src/page/test/components/LabWorkbench.tsx` | 改组件工作台的预览入口 |
| `components/LabParams.tsx` | 组件工作台右侧面板：「参数 / 视觉用例」两页，页签行最右可收起；参数页顶部是边界状态（下拉 + 左右切换按钮），下面按结果接口 schema 平铺载荷字段 | `web/src/page/test/components/LabParams.tsx` | 改组件工作台的页签或用例交互 |
| `components/TemplateWorkbench.tsx` | 模板工作台主区：把当前模板与参数交给 `TemplateStage`，并包 `ContentErrorBoundary` | `web/src/page/test/components/TemplateWorkbench.tsx` | 改模板工作台的预览入口或兜底 |
| `components/TemplateParams.tsx` | 模板工作台右侧面板：「参数 / 视觉用例」两页，页签行最右可收起；参数页按接口 schema 平铺字段 | `web/src/page/test/components/TemplateParams.tsx` | 改模板参数面板或用例展示 |
| `components/lab/LabPanelTabs.tsx` | 两个右侧面板共用的页签行：「参数 / 视觉用例」两枚下划线页签（选中项带粉色下划线、用例页签带条数）与最右的收起钮；收起钮与左侧侧栏的折叠钮同款（`PanelIcon` + 同一套悬停态） | `web/src/page/test/components/lab/LabPanelTabs.tsx` | 改参数面板页签或收起钮 |
| `components/lab/LabCaseList.tsx` | 用例状态条、筛选、分组（可折叠）、单条与批量操作 | `web/src/page/test/components/lab/LabCaseList.tsx` | 改用例列表与动作 |
| `components/lab/FoldSection.tsx` | 折叠分区：箭头 + 标题 + 右侧动作/计数，参数字段行与用例分组共用 | `web/src/page/test/components/lab/FoldSection.tsx` | 改折叠头样式或展开交互 |
| `components/lab/LabList.tsx` | 共用导航列表：按分组列出条目、高亮当前项；种类挂 `data-lab-kind`，模板挂 `data-lab-template` | `web/src/page/test/components/lab/LabList.tsx` | 改左侧列表的分组与选中 |
| `components/lab/LabKindList.tsx` | 组件工作台侧栏：把 18 种结果交给 `LabList` | `web/src/page/test/components/lab/LabKindList.tsx` | 改种类列表 |
| `components/lab/LabTemplateList.tsx` | 模板工作台侧栏：把 12 个模板交给 `LabList` | `web/src/page/test/components/lab/LabTemplateList.tsx` | 改模板列表 |
| `components/lab/LabPreview.tsx` | 把载荷与边界状态装配成假 `ToolItemView`，交给 `ToolResultView`（`data-lab-preview` 钩子） | `web/src/page/test/components/lab/LabPreview.tsx` | 改组件预览的装配方式或失败文案 |
| `components/lab/SchemaForm.tsx` | 共用参数表单：字段平铺、标量控件、复杂值 JSON 框、折叠与可选字段开关；字段行用 `FoldSection` | `web/src/page/test/components/lab/SchemaForm.tsx` | 改字段控件与折叠行为 |
| `components/lab/LabIcon.tsx` | 右栏操作图标 | `web/src/page/test/components/lab/LabIcon.tsx` | 改右栏图标 |
| `types/paramSchema.ts` | 参数 schema 形状：字段、类型节点、枚举、数组项与对象字段 | `web/src/page/test/types/paramSchema.ts` | 改解析器与表单之间的契约 |
| `virtual.d.ts` | `virtual:template-schemas` 与 `virtual:result-schemas` 的虚拟模块声明 | `web/src/page/test/virtual.d.ts` | 改虚拟模块类型 |
| `web/tools/parse-view-schemas.mjs` | 构建期解析器：扫描模板 `types.ts` 与 contract `ToolResultMap`，用 TypeScript checker 生成 schema；由 Vite 插件以虚拟模块注入 | `web/tools/parse-view-schemas.mjs` | 改类型映射、解析范围或新增接口 |
| `constants/labViews.ts` | 引用共享 `PREVIEW_VIEWS`，并列出 5 种边界状态 | `web/src/page/test/constants/labViews.ts` | 改边界状态选项 |
| `types/lab.ts` | 转发共享 `PreviewView` 为 `LabView`，并定义 `LabCase` | `web/src/page/test/types/lab.ts` | 改工作台的数据形状 |
| `utils/labPayload.ts` | `isRecord` 与 `cloneSample`（示例深拷贝，避免表单改到模块常量） | `web/src/page/test/utils/labPayload.ts` | 改示例拷贝或对象收窄 |
| `components/CaseDialog.tsx` | 用例弹窗：一张审计式用例卡（头部 ID / 标题 / 结论、视觉面板三图与差异 chip、断言面板勾叉卡行与折叠步骤、底部动作条）；截图可点开原图，遮罩、Esc 与右上角都可关闭 | `web/src/page/test/components/CaseDialog.tsx` | 改弹窗布局、断言卡行或动作 |
| `components/records/RecordList.tsx` | 测试记录侧栏：按时间倒序列出记录，每项给条数、通过与失败数与耗时 | `web/src/page/test/components/records/RecordList.tsx` | 改记录列表的条目 |
| `components/records/RecordOverview.tsx` | 记录总览：记录头（时间、条数、耗时、徽标）与每个模板/组件的分小计卡，点卡片进该组 | `web/src/page/test/components/records/RecordOverview.tsx` | 改记录总览或小计卡 |
| `components/records/RecordDetail.tsx` | 分组详情：面包屑与用例行（状态点、标题、场景、状态词、耗时、详情按钮） | `web/src/page/test/components/records/RecordDetail.tsx` | 改分组内的用例行 |
| `utils/records.ts` | 记录派生：时间、耗时与状态词的文案，自检用例失败单独说 | `web/src/page/test/utils/records.ts` | 改记录的显示文案 |
| `styles/records.css` | 测试记录皮肤：侧栏清单、记录头、小计卡、色块条、用例行 | `web/src/page/test/styles/records.css` | 改记录页皮肤 |
| `utils/cases.tsx` | 用例派生：状态词、圆点用色（自检反向）、分组与未通过计数 | `web/src/page/test/utils/cases.tsx` | 改状态文案、圆点或分组 |
| `styles/lab.css` | 测试页侧栏与参数面板皮肤：种类/模板列表、字段行、JSON 框、可选开关、原始参数与固定底栏 | `web/src/page/test/styles/lab.css` | 改测试页侧栏与参数面板皮肤 |
| `styles/test.css` | 测试页框架：侧栏视图胶囊、参数面板（白底、左边缘投影、下划线页签、收起滑出）、两个工作台的聊天流与用例弹窗（遮罩、卡面、断言卡行） | `web/src/page/test/styles/test.css` | 改测试页皮肤 |
| `web/src/components/views/preview/templates.tsx` | 模板工作台登记：`TemplatePreview`、`TEMPLATE_PREVIEWS` 与 `TemplateStage`，负责 12 个模板的渲染入口 | `web/src/components/views/preview/templates.tsx` | 加 / 改模板工作台的模板表或渲染入口 |
| `web/src/components/views/preview/template-cases.ts` | 模板用例表：按模板 id 给出视觉回归用的参数变体、分组键、标题与说明（当前覆盖全部 12 个模板） | `web/src/components/views/preview/template-cases.ts` | 加 / 改模板用例参数或分组 |
| `web/src/components/views/preview/template-samples.ts` | 12 份模板示例 props（按模板 props 类型注解） | `web/src/components/views/preview/template-samples.ts` | 改模板示例参数 |
| `web/src/components/segment/index.tsx` | 橡皮分段（共享）：两页侧栏顶部的视图切换共用，`size="sm"` 是侧栏尺寸 | `web/src/components/segment/index.tsx` | 改分段动画或尺寸 |

## 规则

**1. 用例弹窗只发起与展示，不自己算差异。**

- **规则**：执行、截图、像素比对、基线读写都在宿主；页面只调 `fetchVisualCases` / `runVisualRegression` / `fetchVisualProgress` / `approveVisualBaseline` 并渲染。基线按平台分目录；执行器固定有头、按 2x 设备像素比截图。断言清单、选择器与期望文案都来自清单下发的 `asserts`，页面只按顺序把结果对上去，不自己拼断言文案、也不重算通过与否。弹窗只从用例页的「对比」打开，不落 URL：刷新后关闭，执行结果也随之清空。
- **为什么**：浏览器侧既没有稳定的渲染环境，也没有平台基线；在前端算一份只会和宿主的口径分叉。
- **后果**：前端自算折扣（比如拿 `html2canvas`）会得到与基线不可比的图，红灯绿灯都不作数。

**2. 两个工作台走两条渲染路径。**

- **规则**：组件工作台必须经过 `ToolResultView`（`LabPreview` 只装配 `ToolItemView`），边界状态只造状态不改组件；模板工作台直接渲染 `TemplateStage`，外面包 `ContentErrorBoundary`，参数是模板 props。组件显式请求通过宿主执行，两个预览都不向当前对话发送消息。
- **为什么**：组件工作台要测容器的四类回落（空结果、失败、未登记种类、未登记工具）；模板工作台要测模板自己的结构与降级，绕开业务组件与载荷映射。
- **后果**：两条路径混用后，模板会重新依赖载荷字段，或者组件工作台看不到容器兜底。

**3. 外壳复用主界面类名，不另写栅格与收起动画。**

- **规则**：根节点挂 `.appFrame`（带 `data-sidebar`），主区挂 `.appConversation`，收起入口用 `.appCollapseBubbles`；侧栏是页面自己的 `.testSide`。侧栏开合读写 `state.ui.collapsed` 与 `actions.toggleSidebar`，并挂 `useResponsiveCollapse`。
- **为什么**：主界面侧栏的宽度、白底、边缘阴影与收起动画只有一份实现，页面各写一套必然漂移。

**4. 执行器契约：`tab`、`templateCase` 与 `data-*` 钩子保持不变。**

- **规则**：视觉回归执行器（`bangumi/src/utils/web/visual/run.ts`）有两条打开路径。组件路径打开 `/test?tab=lab&kind=<kind>&case=<case>`，参数面板默认在右侧展开（页签行可收起），执行器靠 `data-lab-raw` 写载荷、`data-lab-preview` 截图；原始载荷框默认折叠，执行器先用 `data-lab-raw-toggle` 展开，再填 `data-lab-raw`。模板路径打开 `/test?tab=template&template=<id>&templateCase=<key>`，**不写参数**（页面按 `template-cases.ts` 取该用例的 props），等 `data-template-preview` 后直接截图；用例 `shot: 'none'` 时只等元素 `attached`（空模板的高度为 0，等可见会超时）。种类列表上的 `data-lab-kind` 与模板列表上的 `data-lab-template` 只供人工定位。执行器每次新开页面，面板展开态不落盘，所以默认值必须保持展开。前端改 URL 参数名或上述 `data-*` 属性时，执行器同一次改动里同步。
- **为什么**：选择器与 URL 是跨端契约——前端一改名，执行器只会「等不到元素」然后超时，而快照与构建都不会报错。
- **后果**：超时 60 秒后整批用例报 `error`，排查时看不出是选择器断了还是页面崩了。

**5. 模板工作台编辑模板 props，不从载荷取数。**

- **规则**：新增模板时在 `preview/templates.tsx` 登记 `id / name / unit / sample / 渲染器`，并在 `template-samples.ts` 写一份带模板 props 类型的示例；模板工作台只把这份示例交给模板。参数表单的 schema 由 `web/tools/parse-view-schemas.mjs` 在构建期从 `*TemplateProps` 解析，沿用 prop 名，不额外加显示标签；复杂联合、元组、`Record` 与 `unknown` 回落 JSON，不手工补映射。示例必须是业务层可能发出的合法组合：例如作品卡片的 `layout` 由 `subjectLayout(count)` 决定（≤4 卡片、>4 列表），6 条示例应写 `rows`。模板的视觉用例在 `template-cases.ts` 登记，用例 id 由执行器拼成 `template-<模板 id>@<key>`，参数只写模板接得住的合法组合（可含业务层不会发出的形态，如 `layout=cards` 配五条，用来证明模板不切片）；工作台不按 `result.kind` 取载荷，模板组件也不读载荷。
- **为什么**：模板的接口是 props；从载荷取数会把业务映射带回工作台，模板工作台就测不到模板本身。模板层与业务层各有自己的用例：模板用例量的是形态，业务用例量的是投影，红了能直接定位是哪一层。
- **后果**：一旦从载荷取数，新增一种结果会牵动模板工作台，模板与业务组件的边界重新糊在一起。

**6. 两个工作台共用 schema 表单。**

- **规则**：`web/tools/parse-view-schemas.mjs` 同时解析模板 `*TemplateProps` 与 contract `ToolResultMap`；`SchemaForm` 按 schema 顺序平铺顶层字段，不分组、不认字段名。枚举与布尔给下拉框，数值与字符串给输入框；对象、数组与 `json` 一律给 JSON 文本框，可拖高、可格式化，输入即校验：合法值立刻写回并更新预览，非法值只报错、保留上次有效值。必填字段在名称后标星；可选字段只在右侧给复选框，勾选写入类型默认值（或上次暂存值），取消移除键。每行默认收起，点名称或箭头展开；折叠只隐藏控件、不动值与传入状态。底栏固定重置和原始参数入口，原始值失焦或点「应用」写回。示例只提供初始值。
- **为什么**：两个工作台面对的都是接口，字段/控件不应各维护一份词表；类型映射只写一次，新增字段自动出现。
- **后果**：一旦把字段名、提示、枚举写回工作台，接口新增字段就要同时改表单；两边开始漂移。

**7. 页面懒加载。**

- **规则**：`web/src/router/routes.tsx` 用 `lazy(import('../page/test'))`；示例载荷、模板示例与视觉用例不进主包。

**8. 测试记录只读。**

- **规则**：记录由宿主在「跑全部用例」结束时写，页面只调 `fetchVisualRecords` / `fetchVisualRecord` 读；不在前端聚合、不在前端算「达标」（自检用例反向，口径在宿主）。记录里的用例行只有在清单里还能找到同 ID 时才允许打开弹窗，否则按钮禁用；打开后仍走同一个用例弹窗，结果优先取本次执行、其次取记录里那次。选中记录与分组落在 `record` / `group` 两个查询参数上，刷新与直达都还原。
- **为什么**：达标口径一旦前端各算一份，自检用例会在记录页与列表页显示两种结论；记录里存的用例可能已经被删掉，硬开弹窗会拿到空阈值与空断言。
- **后果**：前端重算会让同一份记录里外两种说法；不判断用例是否还在清单里，弹窗会显示一张没有断言、阈值也不对的空壳。

**9. 只有全量回归落批次报告。**

- **规则**：报告由宿主在 `/api/regression/full` 结束时写进 `runtime/interaction/reports/`，保留最近 20 份；单条、分组与当前列表走 `/api/regression/run`，只刷新状态、不写报告，也不回写已有报告。页面读 `/api/regression/reports` 列清单、按 `?id=` 取快照；报告里的分组名按用例 ID 回当前目录取名，目录里没有的用报告里存下的标题。批次之间的状态取「最近一次」：交互用例看 `/api/interaction/history`，视觉用例看最新一份报告。
- **为什么**：报告是那一次执行的证据，之后的任何执行都不该改动它；把单条结果也写成报告会让「执行记录」既多又不可比。
- **后果**：前端或单条接口一旦顺手落盘，历史批次会被追平或混入不完整结果，红灯绿灯都不再对应某一次完整执行。

**10. 场景示例图由脚本从本地预览页生成。**

- **规则**：`npm run scene:shots -- --origin <本机地址>` 按用例路径（模板页或组件页）截 `[data-template-preview]` / `[data-lab-preview]`，写到 `web/visual/scenes/<用例 id>.png`，已存在的跳过、`--force` 重截；视觉用例直接用已批准的基线，不另存。示例图是场景示意，不是执行证据，详情里标注「预览样本 · 非执行截图」，执行截图仍走视觉记录。
- **为什么**：示例图要在仓库里可维护、可审查；拿它冒充本次执行截图会让红灯有了假证据。
- **后果**：改模板或预览布局后不重截，示例图会停在旧样子；执行截图一旦混进 scenes，之后没人分得清哪张是证据。

## 边界

不覆盖：模板与业务组件的实现（`web/src/components/views/`，用例只登记参数与判定）；结果容器与四态（`web/src/components/views/ToolResultView.tsx`）；视觉执行器、基线图与用例数据（`bangumi/src/utils/web/visual/`）；回归执行、批次报告与场景示例图（`bangumi/src/utils/web/regression/`、`web/visual/scenes/`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。回归记录由宿主保存；批准基线走宿主接口，不在前端写文件。

视觉回归命令是 `npm run check:visual`（跑并比对）与 `npm run visual:approve`（重跑并重建基线），两者都不进 `npm run check`。
