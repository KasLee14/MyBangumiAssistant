# test：测试页

## 功能介绍

`/test` 是**开发期的测试页**，三个视图用侧栏顶部的胶囊切换，共用同一套外壳（左侧栏 + 主区）：

- **模板**（`?tab=template`）：左侧按 4 组列出 12 个模板；主区是主界面同款聊天流（底部带同款输入卡，仅预览不发送），按当前模板渲染示例参数；右侧的「参数」页按接口 schema 顺序平铺字段：标量与枚举给输入框或下拉框，对象与数组给可格式化的 JSON 框，必填标星、可选字段用右侧复选框控制是否传入，每行都能折叠。初始值取 `template-samples.ts`，指定 `?templateCase=<key>` 时取 `template-cases.ts` 的用例参数。
- **组件**（`?tab=lab`）：左侧按分组列出 18 种 `result.kind`；主区聊天流渲染该种类的组件预览；右侧的「参数」页顶部提供边界状态下拉框和循环切换按钮，下面按 `ToolResultMap[kind]` 生成与模板共用的平铺表单。`?tab=lab&kind=subject_search&case=empty` 可直接定位种类与边界状态。组件页可以编辑载荷，或通过「发起真实请求」调用预设工具。失败保留原预览并标明错误。模拟边界与真实数据来源分别标记。
- **回归**（`?tab=regression`）：侧栏分「回归用例」（模板、组件、用户流程）与「分析与报告」（执行记录）两组，底部固定全量回归入口。页面按**场景**组织：模块 → 场景 → 检查项 → 原始用例。模板与组件按注册表顺序聚合业务模块，用户流程各自成组；分组默认收起，展开后是场景卡网格（场景示例图、场景名、状态、检查类型摘要、详情与运行）。顶部是连续比例条（绿=通过、红=失败、其余灰），下面按场景计数与筛选；组件页另有样本回放 / 真实请求来源筛选。点卡片打开左右分栏详情：左边视觉三图（基线 / 本次 / 差异，可切换、可放大）或场景示例，右边按断言、视觉、交互分组的检查项卡片，步骤默认收起、点击展开、单项可运行；底栏是场景整体状态与运行场景。`suite=template|component|flow|history`；旧链接的 `mock` 归到模板、`replay` / `live` / `coverage` 归到组件。报告弹窗按原始用例统计，默认只看未通过项，历史报告只读。

两个工作台的右侧面板只有「参数」一页，页签行最右可收起。工作台不再承担视觉用例浏览与执行职责：正式用例、场景、执行结果与三图都在回归页，工作台只保留参数编辑、样本与载荷预览、真实请求、边界状态切换和面板折叠。

两个工作台的主区预览由 `TemplateStage` 或 `ToolResultView` 渲染；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`，执行器依赖这两个钩子与参数面板的 `data-*` 属性，改 URL 参数或钩子要同步视觉执行器。

执行、截图、像素比对与基线读写都在宿主（`bangumi/src/utils/web/visual/`），页面只发起请求并渲染。回归的场景映射、检查项结果与执行计划在 `bangumi/src/utils/web/regression/`。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：侧栏三个视图胶囊、模板与组件状态、参数面板展开与收起；回归页只装配 `Regression` | `web/src/page/test/index.tsx` | 改页面骨架、视图切换或工作台参数 |
| `components/Regression.tsx` | 回归页装配：读目录与检查项结果，跑检查项，串起场景看板、执行记录与两个弹窗 | `web/src/page/test/components/Regression.tsx` | 改回归页骨架、数据刷新或执行入口 |
| `components/regression/RegressionNav.tsx` | 回归侧栏：模板 / 组件 / 用户流程 / 执行记录、场景条数与底部全量入口 | `web/src/page/test/components/regression/RegressionNav.tsx` | 改侧栏分区或全量入口 |
| `components/regression/CaseBoard.tsx` | 场景看板：按模块分组、场景卡、连续比例条、场景级筛选与批量执行 | `web/src/page/test/components/regression/CaseBoard.tsx` | 改用例分组、筛选或场景卡 |
| `components/regression/CaseDetail.tsx` | 场景详情：左三图或场景示例，右按断言 / 视觉 / 交互展开检查项；含放大层与基线批准入口 | `web/src/page/test/components/regression/CaseDetail.tsx` | 改场景详情分栏或检查项交互 |
| `components/regression/RunRecords.tsx` | 执行记录：全量回归批次表（结果、通过率、失败、阻塞、耗时、报告），标注统计单位为原始用例 | `web/src/page/test/components/regression/RunRecords.tsx` | 改执行记录表 |
| `components/regression/ReportDialog.tsx` | 全量报告：通过率、五类执行情况、未通过明细与历史快照入口；只读 | `web/src/page/test/components/regression/ReportDialog.tsx` | 改报告内容或筛选 |
| `components/regression/parts.tsx` | 共用小组件：状态徽标、状态点、逐条色条、连续比例条、检查类别图标与弹窗外壳 | `web/src/page/test/components/regression/parts.tsx` | 改状态样式或弹窗外壳 |
| `utils/regression.ts` | 模块与场景分组、名称派生、搜索匹配、来源摘要与旧报告兼容 | `web/src/page/test/utils/regression.ts` | 改分组顺序、搜索或文案 |
| `utils/regressionState.ts` | 场景状态优先级、检查项结果合并、统计、比例条百分比与失败步骤定位 | `web/src/page/test/utils/regressionState.ts` | 改状态口径、结果合并或统计 |
| `utils/regressionData.ts` | 回归取数与执行：目录、检查项最近结果、批次报告、检查项执行与全量进度 | `web/src/page/test/utils/regressionData.ts` | 改取数、缓存或执行状态 |
| `styles/regression.css` | 回归页皮肤：侧栏分区、记录头与小计卡、场景卡、连续比例条、场景详情、检查项卡片、三图与放大层；两个弹窗挂在本页内容列里，内容限宽规则要排除遮罩（`.regOverlay` 是整屏浮层） | `web/src/page/test/styles/regression.css` | 改回归页样式 |
| `components/LabStream.tsx` | 两个工作台共用的聊天流外壳：预览区与底部输入卡；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`；不再渲染标题与种类行 | `web/src/page/test/components/LabStream.tsx` | 改聊天流布局或输入卡 |
| `components/LabWorkbench.tsx` | 组件工作台主区：把当前种类与载荷交给 `LabPreview` | `web/src/page/test/components/LabWorkbench.tsx` | 改组件工作台的预览入口 |
| `components/LabParams.tsx` | 组件工作台右侧面板：参数页顶部是边界状态（下拉 + 左右切换按钮），下面按结果接口 schema 平铺载荷字段 | `web/src/page/test/components/LabParams.tsx` | 改组件工作台的参数与请求入口 |
| `components/TemplateWorkbench.tsx` | 模板工作台主区：把当前模板与参数交给 `TemplateStage`，并包 `ContentErrorBoundary` | `web/src/page/test/components/TemplateWorkbench.tsx` | 改模板工作台的预览入口或兜底 |
| `components/TemplateParams.tsx` | 模板工作台右侧面板：参数页按接口 schema 平铺字段 | `web/src/page/test/components/TemplateParams.tsx` | 改模板参数面板 |
| `components/lab/LabPanelTabs.tsx` | 两个右侧面板共用的标题行：「参数」与最右的收起钮 | `web/src/page/test/components/lab/LabPanelTabs.tsx` | 改参数面板标题或收起钮 |
| `components/lab/FoldSection.tsx` | 折叠分区：箭头 + 标题 + 右侧动作/计数，参数字段行共用 | `web/src/page/test/components/lab/FoldSection.tsx` | 改折叠头样式或展开交互 |
| `components/lab/LabList.tsx` | 共用导航列表：按分组列出条目、高亮当前项；种类挂 `data-lab-kind`，模板挂 `data-lab-template` | `web/src/page/test/components/lab/LabList.tsx` | 改左侧列表的分组与选中 |
| `components/lab/LabKindList.tsx` | 组件工作台侧栏：把 18 种结果交给 `LabList` | `web/src/page/test/components/lab/LabKindList.tsx` | 改种类列表 |
| `components/lab/LabTemplateList.tsx` | 模板工作台侧栏：把 12 个模板交给 `LabList` | `web/src/page/test/components/lab/LabTemplateList.tsx` | 改模板列表 |
| `components/lab/LabPreview.tsx` | 把载荷与边界状态装配成假 `ToolItemView`，交给 `ToolResultView`（`data-lab-preview` 钩子） | `web/src/page/test/components/lab/LabPreview.tsx` | 改组件预览的装配方式或失败文案 |
| `components/lab/SchemaForm.tsx` | 共用参数表单：字段平铺、标量控件、复杂值 JSON 框、折叠与可选字段开关；字段行用 `FoldSection` | `web/src/page/test/components/lab/SchemaForm.tsx` | 改字段控件与折叠行为 |
| `components/lab/LabIcon.tsx` | 右栏参数图标 | `web/src/page/test/components/lab/LabIcon.tsx` | 改右栏图标 |
| `types/paramSchema.ts` | 参数 schema 形状：字段、类型节点、枚举、数组项与对象字段 | `web/src/page/test/types/paramSchema.ts` | 改解析器与表单之间的契约 |
| `virtual.d.ts` | `virtual:template-schemas` 与 `virtual:result-schemas` 的虚拟模块声明 | `web/src/page/test/virtual.d.ts` | 改虚拟模块类型 |
| `web/tools/parse-view-schemas.mjs` | 构建期解析器：扫描模板 `types.ts` 与 contract `ToolResultMap`，用 TypeScript checker 生成 schema；由 Vite 插件以虚拟模块注入 | `web/tools/parse-view-schemas.mjs` | 改类型映射、解析范围或新增接口 |
| `constants/labViews.ts` | 引用共享 `PREVIEW_VIEWS`，并列出 5 种边界状态 | `web/src/page/test/constants/labViews.ts` | 改边界状态选项 |
| `types/lab.ts` | 转发共享 `PreviewView` 为 `LabView`，并定义 `LabCase` | `web/src/page/test/types/lab.ts` | 改工作台的数据形状 |
| `utils/labPayload.ts` | `isRecord` 与 `cloneSample`（示例深拷贝，避免表单改到模块常量） | `web/src/page/test/utils/labPayload.ts` | 改示例拷贝或对象收窄 |
| `utils/regressionState.test.ts` | 回归状态纯函数测试：状态优先级、结果合并、统计口径、比例条与失败步骤定位 | `web/src/page/test/utils/regressionState.test.ts` | 加状态口径回归用例 |
| `styles/lab.css` | 测试页侧栏与参数面板皮肤：种类/模板列表、字段行、JSON 框、可选开关、原始参数与固定底栏 | `web/src/page/test/styles/lab.css` | 改测试页侧栏与参数面板皮肤 |
| `styles/test.css` | 测试页框架：侧栏视图胶囊、参数面板（白底、左边缘投影、下划线页签、收起滑出）、两个工作台的聊天流 | `web/src/page/test/styles/test.css` | 改测试页皮肤 |
| `web/src/components/views/preview/templates.tsx` | 模板工作台登记：`TemplatePreview`、`TEMPLATE_PREVIEWS` 与 `TemplateStage`，负责 12 个模板的渲染入口 | `web/src/components/views/preview/templates.tsx` | 加 / 改模板工作台的模板表或渲染入口 |
| `web/src/components/views/preview/template-cases.ts` | 模板用例表：按模板 id 给出视觉回归用的参数变体、分组键、标题与说明（当前覆盖全部 12 个模板） | `web/src/components/views/preview/template-cases.ts` | 加 / 改模板用例参数或分组 |
| `web/src/components/views/preview/template-samples.ts` | 12 份模板示例 props（按模板 props 类型注解） | `web/src/components/views/preview/template-samples.ts` | 改模板示例参数 |
| `web/src/components/segment/index.tsx` | 橡皮分段（共享）：两页侧栏顶部的视图切换共用，`size="sm"` 是侧栏尺寸 | `web/src/components/segment/index.tsx` | 改分段动画或尺寸 |

## 规则

**1. 视觉详情只展示，不自己算差异。**

- **规则**：执行、截图、像素比对、基线读写都在宿主；页面只调 `fetchRegressionResults` / `runRegressionChecks` / `approveVisualBaseline` 并渲染。基线按平台分目录；执行器固定有头、按 2x 设备像素比截图。三图地址由 `VisualRunView` 的 `runId` 与 `baseline` / `actual` / `diff` 文件名拼出，不按文件名猜、也不拿其他场景的结果。历史报告没有 `visual` 引用时显示「历史未保存截图」，不静默替换成最新结果。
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

- **规则**：新增模板时在 `preview/templates.tsx` 登记 `id / name / unit / sample / 渲染器`，并在 `template-samples.ts` 写一份带模板 props 类型的示例；模板工作台只把这份示例交给模板。参数表单的 schema 由 `web/tools/parse-view-schemas.mjs` 在构建期从 `*TemplateProps` 解析，沿用 prop 名，不额外加显示标签；复杂联合、元组、`Record` 与 `unknown` 回落 JSON，不手工补映射。示例必须是业务层可能发出的合法组合：例如作品卡片的 `layout` 由 `subjectLayout(count)` 决定（≤4 卡片、>4 列表），6 条示例应写 `rows`。模板的视觉用例在 `template-cases.ts` 登记，用例 id 由执行器拼成 `template-<模板 id>@<key>`，参数只写模板接得住的合法组合（可含业务层不会发出的形态，如 `layout=cards` 配五条，用来证明模板不切片）；工作台不按 `result.kind` 取载荷，模板组件也不读载荷。宿主视觉用例的 `template`/`case` 必须命中这份登记，同一模板的 key 不得重复；`npm run regression:audit` 读取两边的登记并在找不到参数或重复 key 时直接报错，防止 URL 未命中时静默回落模板示例。
- **为什么**：模板的接口是 props；从载荷取数会把业务映射带回工作台，模板工作台就测不到模板本身。模板层与业务层各有自己的用例：模板用例量的是形态，业务用例量的是投影，红了能直接定位是哪一层。
- **后果**：一旦从载荷取数，新增一种结果会牵动模板工作台，模板与业务组件的边界重新糊在一起。

**6. 两个工作台共用 schema 表单。**

- **规则**：`web/tools/parse-view-schemas.mjs` 同时解析模板 `*TemplateProps` 与 contract `ToolResultMap`；`SchemaForm` 按 schema 顺序平铺顶层字段，不分组、不认字段名。枚举与布尔给下拉框，数值与字符串给输入框；对象、数组与 `json` 一律给 JSON 文本框，可拖高、可格式化，输入即校验：合法值立刻写回并更新预览，非法值只报错、保留上次有效值。必填字段在名称后标星；可选字段只在右侧给复选框，勾选写入类型默认值（或上次暂存值），取消移除键。每行默认收起，点名称或箭头展开；折叠只隐藏控件、不动值与传入状态。底栏固定重置和原始参数入口，原始值失焦或点「应用」写回。示例只提供初始值。
- **为什么**：两个工作台面对的都是接口，字段/控件不应各维护一份词表；类型映射只写一次，新增字段自动出现。
- **后果**：一旦把字段名、提示、枚举写回工作台，接口新增字段就要同时改表单；两边开始漂移。

**7. 页面懒加载。**

- **规则**：`web/src/router/routes.tsx` 用 `lazy(import('../page/test'))`；示例载荷、模板示例与视觉用例不进主包。

**8. 只有全量回归落批次报告。**

- **规则**：报告由宿主在 `/api/regression/full` 结束时写进 `runtime/interaction/reports/`，保留最近 20 份；单条、检查项与分组走 `/api/regression/run`，只返回结果、不写报告，也不回写已有报告。页面的状态恢复走 `/api/regression/results`：交互用例看 `runtime/interaction/history.json`，视觉用例扫 `runtime/visual/<runId>/meta.json`，按检查项 ID 取最近一次。单次执行返回的结果按 `at` 与持久化结果合并，较新的覆盖较旧的。批次报告按原始用例统计，场景看板按场景统计，两处分母不同，界面必须标注。
- **为什么**：报告是那一次执行的证据，之后的任何执行都不该改动它；把单条结果也写成报告会让「执行记录」既多又不可比。单次执行的视觉结果只更新内存与产物，不冒充历史。
- **后果**：前端或单条接口一旦顺手落盘，历史批次会被追平或混入不完整结果，红灯绿灯都不再对应某一次完整执行。

**9. 场景示例图由脚本从本地预览页生成。**

- **规则**：`npm run scene:shots -- --origin <本机地址>` 按用例路径（模板页或组件页）截 `[data-template-preview]` / `[data-lab-preview]`，写到 `web/visual/scenes/<用例 id>.png`，已存在的跳过、`--force` 重截；视觉用例直接用已批准的基线，不另存。场景卡的图取该场景的 `sceneCaseId`（只有示例图或已批准基线存在时才有），没有或加载失败都显示「无截图」。示例图是场景示意，不是执行证据；执行截图与三图仍由视觉产物提供。
- **为什么**：示例图要在仓库里可维护、可审查；拿它冒充本次执行截图会让红灯有了假证据。
- **后果**：改模板或预览布局后不重截，示例图会停在旧样子；执行截图一旦混进 scenes，之后没人分得清哪张是证据。

**10. 场景身份稳定，映射可审计。**

- **规则**：四层身份固定为 模块 → 场景 → 检查项 → 原始用例。场景 ID 是 `<模块类别>:<模块键>:<场景键>`，检查项 ID 是 `<原始用例 ID>#<类别>`，两者都不含展示名称；改名只改文案，不改 ID 与历史关联。场景映射由宿主 `regression/scenarios.ts` 显式登记与派生：视觉用例按 `@` 后的用例键成场景，交互用例按模板用例键归入同一场景，样本回放与真实请求按变体拆开，用户流程各自成场景，`template-switch` 归到 `workbench` 模块。新增用例后必须跑 `npm run regression:audit`（内含场景映射审计）与 `npm run test:regression`；未映射、未知模块、失效引用、重复映射都会报错。
- **为什么**：场景是用户管理测试的单位，原始用例是执行单位；没有稳定 ID，改名或重排就会把历史结果串到别的场景。
- **后果**：按标题相似或文件顺序自动合并，会把不同数据前提的用例并成一个场景，红灯绿灯都不再对应同一个业务事实。

**11. 执行计划去重，检查项结论互相独立。**

- **规则**：场景、模块与全量执行都先按检查项建计划，同一原始用例一次执行里只跑一次（视觉用例的断言与视觉检查共享同一次截图）。断言与视觉各出各的结论：DOM 断言失败而截图一致时断言失败、视觉通过；断言通过而截图不同时视觉失败。缺基线按阻塞处理，不当作通过。场景状态按失败 → 阻塞 → 未运行 → 通过判断，任一检查失败或未运行，场景都不显示通过。单独运行一个检查项时只更新该检查项，不覆盖其他检查的已有结果。
- **为什么**：一次执行里重复跑同一条视觉用例既慢又会让产物与结果对不上；把两类结论合成一个状态，界面就分不清是行为错了还是画面变了。
- **后果**：合并结论会让「视觉通过、断言失败」在卡片上显示成「视觉失败」，三图与断言证据互相矛盾。

**12. 统计口径分开。**

- **规则**：回归看板的标题、筛选、比例条与模块计数都以**场景**为单位；执行记录与报告以**原始用例**为单位，并在表头与摘要里写明「原始用例」。一个场景多项检查里只有一项失败时，失败场景数只加一。来源筛选按场景实际覆盖的来源匹配，不把视觉用例强行归入样本回放。
- **为什么**：两个分母混用会让「通过率」既不是场景通过率也不是用例通过率，用户无法判断进度。
- **后果**：同一屏出现 181 与 161 两个「总数」却不说明单位，筛选后的比例条也会失去既有含义。

**13. 三图与基线审批只走正式产物。**

- **规则**：左栏三图分别取 `VisualRunView.baseline` / `actual` / `diff` 对应的产物地址；未运行时展示基线并给「待运行」，无基线时给「还没有基线」。批准基线是人工操作，只在有本次截图且非历史快照时出现，提示「批准会用本次截图覆盖基线」；页面不自动批准、不覆盖基线。批准成功后在详情内提示「已批准为基线；重跑后按新基线判定」，失败原因也在详情内显示；批准不会把本次的 `changed` 结果改成通过，必须重跑。点击大图打开放大层，放大层打开时按一次 Escape 只关放大层，再按一次才关场景详情。
- **为什么**：截图与差异图是这次执行的证据，必须与 `runId` 绑定；自动批准会让基线随环境漂移，回归失去意义。
- **后果**：拿最近一次其他场景的截图或模板示例冒充，执行记录与页面展示会互相矛盾。

## 边界

不覆盖：模板与业务组件的实现（`web/src/components/views/`，用例只登记参数与判定）；结果容器与四态（`web/src/components/views/ToolResultView.tsx`）；视觉执行器、基线图与用例数据（`bangumi/src/utils/web/visual/`）；回归场景映射、检查项结果、执行计划与批次报告（`bangumi/src/utils/web/regression/`、`web/visual/scenes/`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。回归记录由宿主保存；批准基线走宿主接口，不在前端写文件。

视觉回归命令是 `npm run check:visual`（跑并比对）与 `npm run visual:approve`（重跑并重建基线），两者都不进 `npm run check`。回归映射审计与单测是仓库根的 `npm run regression:audit` 与 `npm run test:regression`。
