# test：测试页

## 功能介绍

`/test` 是**开发期的测试页**，顶部切换功能预览和回归测试，左上角的当前分类按钮打开默认收起的导航。功能预览保留模板与业务组件两个子入口，通过分组选择对象，预览自动填满可用宽度。回归场景可加载预设，完整参数可在 JSON 模式复制。临时编辑只改变预览，执行仍使用登记输入。

- **模板**（`?tab=template`）：左侧按 4 组列出 12 个模板；主区是主界面同款聊天流（底部带同款输入卡，仅预览不发送），按当前模板渲染示例参数；右侧的「参数」页根据接口 schema 分组展示字段：标量与枚举给输入框或下拉框，对象可展开，数组可增删并展开每一项，必填标星、可选字段用名称列末尾的开关控制是否传入。初始值取 `template-samples.ts`，指定 `?templateCase=<key>` 时取 `template-cases.ts` 的用例参数。
- **组件**（`?tab=lab`）：左侧按分组列出 18 种 `result.kind`；主区聊天流渲染该种类的组件预览；右侧面板在标题行提供真实请求入口，下方是预览状态下拉框，正文按 `ToolResultMap[kind]` 生成与模板共用的参数表单。`?tab=lab&kind=subject_search&case=empty` 可直接定位种类与边界状态。组件页可以编辑载荷，或通过「真实请求」调用预设工具。失败保留原预览并标明错误。来源状态保留给读屏和回归执行器。
- **回归测试**（`?tab=regression`）：侧栏分「回归用例」（模板、组件、页面与交互、用户流程）与「分析与报告」（执行记录）两组，底部固定全量回归入口。页面按**场景**组织：模块 → 场景 → 检查项 → 原始用例。模板与组件按注册表顺序聚合业务模块，用户流程各自成组；每行一个分类，默认收起。横条每段对应一个场景，绿色通过、红色失败、黄色阻塞、灰色未运行。悬停显示名称和状态，点击直接查看详情。展开分类可看场景卡、预览场景或运行本组。顶部按场景状态筛选，提供执行记录和运行本地检查入口。点场景卡后通过 detail 参数打开左右分栏详情：左边视觉三图（基线 / 本次 / 差异，可切换、可放大）或场景示例，右边按断言、视觉、交互分组的检查项卡片，步骤默认收起、点击展开、单项可运行；底栏是场景整体状态与运行场景。`suite=template|component|page|flow|history`；旧链接的 `mock` 归到模板、`replay` / `live` 归到组件，旧的 `suite=coverage` 归到组件，`tab=coverage` 回落到业务组件预览。筛选内本地检查仅包含固定样本和回放，选中真实请求或模型流程会提示外部调用成本。报告弹窗按原始用例统计，默认只看未通过项，历史报告只读。

- **本地资源与本地播放器**（`?tab=regression&suite=page`）可分组运行。资源页检查分组、搜索、重扫、设置和删除确认，播放器检查选集、跨入口续播、进度边界、快捷键、字幕和错误恢复。每条用例使用独立目录样本和浏览器存储，不读取真实媒体库。


打开左上角导航时，当前条目所在组展开。各组可独立收展，悬停可查看条目标识。右栏使用白底、留白和细线分组。顶部可切换参数与 JSON、重置和收起，业务组件另有真实请求按钮及预览状态下拉框。只有正文滚动。工作台不再承担视觉用例浏览与执行职责：正式用例、场景、执行结果与三图都在回归页，工作台只保留参数编辑、样本与载荷预览、真实请求、边界状态切换和面板折叠。

两个工作台的主区预览由 `TemplateStage` 或 `ToolResultView` 渲染；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`，执行器依赖这两个钩子与参数面板的 `data-*` 属性，改 URL 参数或钩子要同步视觉执行器。

执行、截图、像素比对与基线读写都在宿主（`bangumi/src/utils/web/visual/`），页面只发起请求并渲染。回归的场景映射、检查项结果与执行计划在 `bangumi/src/utils/web/regression/`。

工作台和类型解析器由同级 Git 仓库 `../noir-test-workbench/` 维护。本项目通过 `web/package.json` 引用根目录的版本化安装包。新增业务组件继续修改原注册表。公共界面和解析工具在独立仓库修改，升级流程见 [启动说明](../../../../../START.md)。下表中以 `../noir-test-workbench/` 开头的路径相对本仓库根目录。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| 入口 | 原路由、主题与工作台装配 | `web/src/page/test/index.tsx` | 地址、宿主接入 |
| 项目配置 | 按注册表生成组件与模板条目，接入请求、回归服务与展示名 | `web/src/page/test/components/config.tsx` | 增加显示能力、替换执行服务 |
| 主题 | 把应用颜色与尺寸映射到包内默认变量 | `web/src/page/test/styles/theme.css` | 主题联动 |
| 公共外壳 | 导航、选择、草稿、重置、分层参数面板与回归入口 | `../noir-test-workbench/packages/test-workbench/src/Workbench.tsx` | 公共交互 |
| 接入契约 | 类型、服务、配置和路由 | `../noir-test-workbench/packages/test-workbench/src/types/config.ts` | 接入其他 React 项目 |
| 本地断言 | 独立挂载样本并运行角色与名称检查 | `../noir-test-workbench/packages/test-workbench/src/local.tsx` | 无宿主项目 |
| 解析工具 | 导出类型到字段树 | `../noir-test-workbench/packages/test-workbench-schema/index.mjs` | 类型映射和静态生成 |
| `utils/workbench.ts` | 场景预设与预览定位 | `web/src/page/test/utils/` | 核对场景与预览参数 |
| `styles/workbench.css` | 顶部视图切换、分类导航、预览画布与参数分组 | `../noir-test-workbench/packages/test-workbench/src/styles/workbench.css` | 改工作台布局 |
| `components/TestViews.tsx` | 两个图文入口，路由驱动选中，支持方向键和 Home / End | `../noir-test-workbench/packages/test-workbench/src/components/TestViews.tsx` | 改视图切换与图标 |
| `components/Regression.tsx` | 回归页装配：读目录与检查项结果，跑检查项，串起场景看板、执行记录与两个弹窗 | `../noir-test-workbench/packages/test-workbench/src/components/Regression.tsx` | 改回归页骨架、数据刷新或执行入口 |
| `components/regression/RegressionNav.tsx` | 回归侧栏：模板 / 组件 / 页面与交互 / 用户流程 / 执行记录、场景条数与底部全量入口 | `../noir-test-workbench/packages/test-workbench/src/components/regression/RegressionNav.tsx` | 改侧栏分区或全量入口 |
| `components/regression/CaseBoard.tsx` | 场景看板：按模块分组、场景卡、分段状态条、场景级筛选与批量执行 | `../noir-test-workbench/packages/test-workbench/src/components/regression/CaseBoard.tsx` | 改用例分组、筛选或场景卡 |
| `components/regression/CaseDetail.tsx` | 场景详情：左三图或场景示例，右按断言 / 视觉 / 交互展开检查项；含放大层与基线批准入口 | `../noir-test-workbench/packages/test-workbench/src/components/regression/CaseDetail.tsx` | 改场景详情分栏或检查项交互 |
| `components/regression/RunRecords.tsx` | 执行记录：全量回归批次表（结果、通过率、失败、阻塞、耗时、报告），标注统计单位为原始用例 | `../noir-test-workbench/packages/test-workbench/src/components/regression/RunRecords.tsx` | 改执行记录表 |
| `components/regression/ReportDialog.tsx` | 全量报告：通过率、五类执行情况、未通过明细与历史快照入口；只读 | `../noir-test-workbench/packages/test-workbench/src/components/regression/ReportDialog.tsx` | 改报告内容或筛选 |
| `components/regression/parts.tsx` | 共用小组件：状态徽标、状态点、逐条色条、连续比例条、检查类别图标、骨架占位与确认弹窗 | `../noir-test-workbench/packages/test-workbench/src/components/regression/parts.tsx` | 改状态样式或弹窗外壳 |
| `utils/regression.ts` | 模块与场景分组、名称派生、搜索匹配、来源摘要与旧报告兼容 | `../noir-test-workbench/packages/test-workbench/src/utils/regression.ts` | 改分组顺序、搜索或文案 |
| `utils/regressionState.ts` | 场景状态优先级、检查项结果合并、统计、比例条百分比与失败步骤定位 | `../noir-test-workbench/packages/test-workbench/src/utils/regressionState.ts` | 改状态口径、结果合并或统计 |
| `utils/regressionData.ts` | 回归取数与执行：目录、检查项最近结果、批次报告、检查项执行与全量进度 | `../noir-test-workbench/packages/test-workbench/src/utils/regressionData.ts` | 改取数、缓存或执行状态 |
| `styles/regression.css` | 回归页皮肤：侧栏分区、记录头与小计卡、场景卡、分段状态条、场景详情、检查项卡片、三图与放大层；内容限宽规则排除原生 dialog，场景详情与图片放大层同级 | `../noir-test-workbench/packages/test-workbench/src/styles/regression.css` | 改回归页样式 |
| `components/LabStream.tsx` | 两个工作台共用的聊天流外壳：预览区与底部输入卡；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`；不再渲染标题与种类行 | `web/src/page/test/components/LabStream.tsx` | 改聊天流布局或输入卡 |
| `components/LabWorkbench.tsx` | 组件工作台主区：把当前种类与载荷交给 `LabPreview` | `web/src/page/test/components/LabWorkbench.tsx` | 改组件工作台的预览入口 |
| `components/LabParams.tsx` | 组件工作台右侧面板：真实请求、边界状态和载荷编辑 | `../noir-test-workbench/packages/test-workbench/src/components/LabParams.tsx` | 改组件工作台的参数与请求入口 |
| `components/TemplateWorkbench.tsx` | 模板工作台主区：把当前模板与参数交给 `TemplateStage`，并包 `ContentErrorBoundary` | `web/src/page/test/components/TemplateWorkbench.tsx` | 改模板工作台的预览入口或兜底 |
| `components/lab/LabPanelTabs.tsx` | 两个右侧面板共用的标题行：参数与 JSON 切换、请求入口、重置与收起钮 | `../noir-test-workbench/packages/test-workbench/src/components/lab/LabPanelTabs.tsx` | 改参数面板标题或收起钮 |
| `components/lab/LabList.tsx` | 共用 NavList 导航列表：折叠分组、定位当前项；种类挂 `data-lab-kind`，模板挂 `data-lab-template` | `../noir-test-workbench/packages/test-workbench/src/components/lab/LabList.tsx` | 改左侧列表的分组与选中 |
| `components/lab/LabPreview.tsx` | 把载荷与边界状态装配成假 `ToolItemView`，交给 `ToolResultView`（`data-lab-preview` 钩子） | `web/src/page/test/components/lab/LabPreview.tsx` | 改组件预览的装配方式或失败文案 |
| `constants/paramLabels.ts` | 模板和组件共用的中文短标题 | `web/src/page/test/constants/paramLabels.ts` | 补全字段名 |
| `components/lab/SchemaForm.tsx` | 参数与 JSON 模式、重置和面板装配 | `../noir-test-workbench/packages/test-workbench/src/components/lab/SchemaForm.tsx` | 改参数模式 |
| `components/lab/ParamPage.tsx` | 必填与可选分组、层级导航、数组编辑 | `../noir-test-workbench/packages/test-workbench/src/components/lab/ParamPage.tsx` | 改分层或数字索引 |
| `components/lab/ParamRow.tsx` | 双语字段、标量输入与传入开关 | `../noir-test-workbench/packages/test-workbench/src/components/lab/ParamRow.tsx` | 改字段行 |
| `components/lab/JsonEditor.tsx` | JSON 草稿、校验和格式化 | `../noir-test-workbench/packages/test-workbench/src/components/lab/JsonEditor.tsx` | 改原始参数编辑 |
| `utils/paramFields.ts` | 默认值、中文说明、摘要、可选键写回 | `../noir-test-workbench/packages/test-workbench/src/utils/paramFields.ts` | 改字段规则 |
| `utils/paramFields.test.ts` | 参数结构与写回测试 | `web/src/page/test/utils/paramFields.test.ts` | 验证字段规则 |
| `components/lab/LabIcon.tsx` | 右栏参数图标 | `../noir-test-workbench/packages/test-workbench/src/components/lab/LabIcon.tsx` | 改右栏图标 |
| `types/paramSchema.ts` | 参数 schema 形状：字段、类型节点、枚举、数组项与对象字段 | `../noir-test-workbench/packages/test-workbench/src/types/paramSchema.ts` | 改解析器与表单之间的契约 |
| `virtual.d.ts` | `virtual:template-schemas` 与 `virtual:result-schemas` 的虚拟模块声明 | `web/src/page/test/virtual.d.ts` | 改虚拟模块类型 |
| `web/tools/parse-view-schemas.mjs` | 构建期解析器：扫描模板 `types.ts` 与 contract `ToolResultMap`，用 TypeScript checker 生成 schema；由 Vite 插件以虚拟模块注入 | `web/tools/parse-view-schemas.mjs` | 改类型映射、解析范围或新增接口 |
| `constants/labViews.ts` | 引用共享 `PREVIEW_VIEWS`，并列出 5 种边界状态 | `web/src/page/test/constants/labViews.ts` | 改边界状态选项 |
| `types/lab.ts` | 转发共享 `PreviewView` 为 `LabView`，并定义 `LabCase` | `web/src/page/test/types/lab.ts` | 改工作台的数据形状 |
| `utils/labPayload.ts` | 项目载荷收窄，样本副本由工作台创建 | `web/src/page/test/utils/labPayload.ts` | 改示例拷贝或对象收窄 |
| `utils/regressionState.test.ts` | 回归状态纯函数测试：状态优先级、结果合并、统计口径、比例条与失败步骤定位 | `web/src/page/test/utils/regressionState.test.ts` | 加状态口径回归用例 |
| `styles/lab.css` | 测试页侧栏与参数面板皮肤：种类/模板列表、字段行、JSON 框、可选开关、原始参数与固定顶栏 | `../noir-test-workbench/packages/test-workbench/src/styles/lab.css` | 改测试页侧栏与参数面板皮肤 |
| `styles/test.css` | 测试页框架：顶部图文入口、参数面板折叠、两个工作台的聊天流 | `../noir-test-workbench/packages/test-workbench/src/styles/test.css` | 改测试页皮肤 |
| `web/src/components/views/preview/templates.tsx` | 模板工作台登记：`TemplatePreview`、`TEMPLATE_PREVIEWS` 与 `TemplateStage`，负责 12 个模板的渲染入口 | `web/src/components/views/preview/templates.tsx` | 加 / 改模板工作台的模板表或渲染入口 |
| `web/src/components/views/preview/template-cases.ts` | 模板用例表：按模板 id 给出视觉回归用的参数变体、分组键、标题与说明（当前覆盖全部 12 个模板） | `web/src/components/views/preview/template-cases.ts` | 加 / 改模板用例参数或分组 |
| `web/src/components/views/preview/template-samples.ts` | 12 份模板示例 props（按模板 props 类型注解） | `web/src/components/views/preview/template-samples.ts` | 改模板示例参数 |

## 规则

**1. 视觉详情只展示，不自己算差异。**

- **规则**：执行、截图、像素比对、基线读写都在宿主；页面只调 `fetchRegressionResults` / `runRegressionChecks` / `approveVisualBaseline` 并渲染。基线按平台分目录；执行器固定有头、按 2x 设备像素比截图。三图地址由 `VisualRunView` 的 `runId` 与 `baseline` / `actual` / `diff` 文件名拼出，不按文件名猜、也不拿其他场景的结果。历史报告没有 `visual` 引用时显示「历史未保存截图」，不静默替换成最新结果。
- **为什么**：浏览器侧既没有稳定的渲染环境，也没有平台基线；在前端算一份只会和宿主的口径分叉。
- **后果**：前端自算折扣（比如拿 `html2canvas`）会得到与基线不可比的图，红灯绿灯都不作数。

**2. 两个工作台走两条渲染路径。**

- **规则**：组件工作台必须经过 `ToolResultView`（`LabPreview` 只装配 `ToolItemView`），边界状态只造状态不改组件；模板工作台直接渲染 `TemplateStage`，外面包 `ContentErrorBoundary`，参数是模板 props。组件显式请求通过宿主执行，标题行真实请求按钮用 `RESULT_SPECS` 提示工具名，宿主使用固定输入。下方表单编辑返回值。请求期间和失败时保留原来源，失败原因单独显示，手动编辑或重置时使旧请求失效。两个预览都不向当前对话发送消息。
- **为什么**：组件工作台要测容器的四类回落（空结果、失败、未登记种类、未登记工具）；模板工作台要测模板自己的结构与降级，绕开业务组件与载荷映射。
- **后果**：两条路径混用后，模板会重新依赖载荷字段，或者组件工作台看不到容器兜底。

**3. 工作台独立管理分类导航。**

- **规则**：顶部视图栏与 `.appFrame` 放在 `.testWorkspace` 中，主区挂 `.appConversation`。左上角的 `[data-test-navigation]` 按钮打开包含 `.testSide` 的对话框，选择对象或按 Escape 关闭。
- **为什么**：分类导航默认收起，打开时不挤压预览画布，也不改变主界面的侧栏偏好。

**4. 执行器契约：`tab`、`templateCase` 与 `data-*` 钩子保持不变。**

- **规则**：视觉回归执行器（`bangumi/src/utils/web/visual/run.ts`）有两条打开路径。组件路径打开 `/test?tab=lab&kind=<kind>&case=<case>`，参数面板默认在右侧展开（标题行可收起），执行器靠 `data-lab-raw` 写载荷、`data-lab-preview` 截图；原始载荷框默认折叠，执行器先用 `data-lab-raw-toggle` 展开，再填 `data-lab-raw`。模板路径打开 `/test?tab=template&template=<id>&templateCase=<key>`，**不写参数**（页面按 `template-cases.ts` 取该用例的 props），等 `data-template-preview` 后直接截图；用例 `shot: 'none'` 时只等元素 `attached`（空模板的高度为 0，等可见会超时）。种类列表上的 `data-lab-kind` 与模板列表上的 `data-lab-template` 用于条目定位，模板切换用例依赖后者。执行器每次新开页面，面板展开态不落盘，所以默认值必须保持展开。前端改 URL 参数名或上述 `data-*` 属性时，执行器同一次改动里同步。
- **为什么**：选择器与 URL 是跨端契约——前端一改名，执行器只会「等不到元素」然后超时，而快照与构建都不会报错。
- **后果**：超时 60 秒后整批用例报 `error`，排查时看不出是选择器断了还是页面崩了。

**5. 模板工作台编辑模板 props，不从载荷取数。**

- **规则**：新增模板时在 `preview/templates.tsx` 登记 `id / name / unit / sample / 渲染器`，并在 `template-samples.ts` 写一份带模板 props 类型的示例；模板工作台只把这份示例交给模板。参数表单的 schema 由 `web/tools/parse-view-schemas.mjs` 在构建期从 `*TemplateProps` 解析，读取接口注释作为说明并保留 prop 名；无判别字段的复杂联合、`Record` 与 `unknown` 回落 JSON，不手工补映射。示例必须是业务层可能发出的合法组合：例如作品卡片的 `layout` 由 `subjectLayout(count)` 决定（≤4 卡片、>4 列表），6 条示例应写 `rows`。模板的视觉用例在 `template-cases.ts` 登记，用例 id 由执行器拼成 `template-<模板 id>@<key>`，参数只写模板接得住的合法组合（可含业务层不会发出的形态，如 `layout=cards` 配五条，用来证明模板不切片）；工作台不按 `result.kind` 取载荷，模板组件也不读载荷。宿主视觉用例的 `template`/`case` 必须命中这份登记，同一模板的 key 不得重复；`npm run regression:audit` 读取两边的登记并在找不到参数或重复 key 时直接报错，防止 URL 未命中时静默回落模板示例。
- **为什么**：模板的接口是 props；从载荷取数会把业务映射带回工作台，模板工作台就测不到模板本身。模板层与业务层各有自己的用例：模板用例量的是形态，业务用例量的是投影，红了能直接定位是哪一层。
- **后果**：一旦从载荷取数，新增一种结果会牵动模板工作台，模板与业务组件的边界重新糊在一起。

**6. 两个工作台共用 schema 表单。**

- **规则**　`web/tools/parse-view-schemas.mjs` 从模板 `*TemplateProps` 和 contract 的 `ToolResultMap` 生成字段树。参数表按接口的 `required` 标记分成必填与可选，组内保留声明顺序。原始键名下方显示中文说明，优先采用简短注释，缺省时查 `constants/paramLabels.ts`。可选开关在行末，取消传入时删除键，同层重新开启时恢复原值。枚举和布尔用下拉框，数字和字符串用输入框。
- **分层编辑**　对象和数组从右侧入口逐层进入，返回后保留父层状态。对象数组按数字索引选择，返回时标记最近查看的条目。加号按类型创建新项，编辑模式可删除条目。简单数组按行编辑，定长元组固定位置，含 kind 的联合按类别切换。无法推断结构的值使用 JSON 编辑器。顶部支持切换完整 JSON、重置和收起。合法 JSON 实时更新预览，错误时保留上次有效值，失焦格式化有效内容。
- **为什么**：两个工作台面对的都是接口，字段/控件不应各维护一份词表；类型映射只写一次，新增字段自动出现。
- **后果**：一旦把字段名、提示、枚举写回工作台，接口新增字段就要同时改表单；两边开始漂移。

**7. 页面懒加载。**

- **规则**：`web/src/router/routes.tsx` 用 `lazy(import('../page/test'))`；示例载荷、模板示例与视觉用例不进主包。

**8. 只有全量回归落批次报告。**

- **规则**：报告由宿主在 `/api/regression/full` 结束时写进 `runtime/interaction/reports/`，保留最近 20 份；单条、检查项与分组走 `/api/regression/run`，只返回结果、不写报告，也不回写已有报告。页面的状态恢复走 `/api/regression/results`：交互用例看 `runtime/interaction/history.json`，视觉用例扫 `runtime/visual/<runId>/meta.json`，按检查项 ID 取最近一次。单次执行返回的结果按 `at` 与持久化结果合并，较新的覆盖较旧的。批次报告按原始用例统计，场景看板按场景统计，两处分母不同，单次执行中的结果跨视图保存在当前页面会话，界面必须标注。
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

- **规则**：回归看板的标题、筛选、比例条与模块计数都以**场景**为单位；执行记录与报告以**原始用例**为单位，并在表头与摘要里写明「原始用例」。一个场景多项检查里只有一项失败时，失败场景数只加一。运行本地检查只取当前匹配场景里的固定样本和回放。运行本组和场景时包含相应的完整检查，若涉及真实请求或模型对话会要求确认。全量运行和含外部调用的检查使用 Dialog 提示费用，确认后再次检查运行状态。关闭或取消均不提交。
- **为什么**：两个分母混用会让「通过率」既不是场景通过率也不是用例通过率，用户无法判断进度。
- **后果**：同一屏出现 181 与 161 两个「总数」却不说明单位，筛选后的比例条也会失去既有含义。

**13. 三图与基线审批只走正式产物。**

- **规则**：左栏三图分别取 `VisualRunView.baseline` / `actual` / `diff` 对应的产物地址；未运行时展示基线并给「待运行」，无基线时给「还没有基线」。批准基线是人工操作，只在有本次截图且非历史快照时出现，提示「批准会用本次截图覆盖基线」；页面不自动批准、不覆盖基线。批准成功后在详情内提示「已批准为基线；重跑后按新基线判定」，失败原因也在详情内显示；批准不会把本次的 `changed` 结果改成通过，必须重跑。点击大图打开放大层，放大层打开时按一次 Escape 只关放大层，再按一次才关场景详情。
- **为什么**：截图与差异图是这次执行的证据，必须与 `runId` 绑定；自动批准会让基线随环境漂移，回归失去意义。
- **后果**：拿最近一次其他场景的截图或模板示例冒充，执行记录与页面展示会互相矛盾。

## 边界

不覆盖：模板与业务组件的实现（`web/src/components/views/`，用例只登记参数与判定）；结果容器与四态（`web/src/components/views/ToolResultView.tsx`）；视觉执行器、基线图与用例数据（`bangumi/src/utils/web/visual/`）；回归场景映射、检查项结果、执行计划与批次报告（`bangumi/src/utils/web/regression/`、`web/visual/scenes/`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。回归记录由宿主保存；批准基线走宿主接口，不在前端写文件。

视觉回归命令是 `npm run check:visual`（跑并比对）与 `npm run visual:approve`（重跑并重建基线），两者都不进 `npm run check`。回归映射审计与单测是仓库根的 `npm run regression:audit` 与 `npm run test:regression`。

## Noir UI 适配

本地依赖 0.1.2 尚未导出 NavList。来自 noir-UI 的导航暂由 `../noir-test-workbench/packages/test-workbench/src/components/lab/NavList.tsx` 与 `../noir-test-workbench/packages/test-workbench/src/styles/nav-list.css` 随工作台封装。后续发布包同时支持导航列表与现有动效时，可改回包导入。

预览左栏用 NOIR UI 的 Tabs 切换类型，页签下方直接用 NavList 展示分组和链接。组件预览使用 Select 切换预览状态，执行器按“预览状态”组合框及选项名称操作。参数模式和回归状态筛选使用 SegmentedControl，保留 JSON 入口的 data-lab-raw-toggle 标记和各状态的颜色图例。参数分组用原生按钮直接开合，进入子层和返回均无动画。回归分类使用 Card 和 ResizeTransition。LabStream 使用 Composer 的 previewOnly 模式，输入只保存在本页。回归 Sheet 包装 Dialog，检查项展开使用 ResizeTransition，参数使用 Disclosure，截图使用 Image，放大时用独立的 ImagePreview。用例和记录的加载、空态分别使用 Skeleton 和 EmptyState。

左栏和右侧参数面板共用 noir-UI Sidebar。右栏使用 side="right"，宽度随窗口调整，由 panelOpen 控制，表单在收起时保留。
