# test：测试页

## 功能介绍

`/test` 是**开发期的测试页**，三个视图用顶部分段切换，共用同一套外壳（左侧栏 + 主区）：

- **模板工作台**（`?tab=template`）：左侧按 4 组列出 12 个模板；主区是主界面同款聊天流（底部带同款输入卡，仅预览不发送），按当前模板渲染示例参数；右侧是**模板参数**面板（「参数 / 视觉用例」两页，可收起）。参数页由 `*TemplateProps` 接口解析出的 schema 生成：**每个顶层字段一张卡**，卡头是字段名，数组卡头带条数与「+ 添加」；字段名取 prop 名，枚举取字面量，数组/对象/可空/JSON 各自用对应控件；不维护中文名、分组标题或说明。示例值仍来自 `template-samples.ts`，只作为初始值。用例页列出**使用该模板的结果用例**（按 `kind` 前缀），点条目跳到组件工作台看该用例，点「对比」到视觉实验室看三图。
- **组件工作台**（`?tab=lab`）：左侧按分组列出 18 种 `result.kind`；主区聊天流渲染该种类的组件预览；右侧是该种类的**载荷参数**面板（「参数 / 视觉用例」两页，可收起）。参数页含边界状态与按 `ToolResultMap[kind]` 接口生成的载荷表单（同样按顶层字段分卡，字段名、枚举、数组、对象与 JSON 控件都从类型解析），原始 JSON 收进底部；用例页列出该种类（按 `kind` 归类，自检用例不计入）的视觉用例，可跑单条、跑全部、只跑未通过；点条目把主区预览切到该用例的边界状态，点「对比」跳到视觉实验室看三图。`?tab=lab&kind=subject_search&case=empty` 可直接落到某个种类与边界状态。
- **视觉实验室**（`?tab=visual`）：左侧按场景类别列出视觉用例（`BranchMenu`，行尾是状态徽标），主区**同一页并排展示基准图、本次截图与差异图**（每张图下方标尺寸），下方是判定（差异像素、占比、尺寸、阈值、可折叠步骤）与执行/批准动作。只显示本次打开后的结果，刷新即清空。

两个工作台都只在前端模拟，不请求宿主、不读会话；视觉实验室的判定与步骤由宿主回传。

两个工作台的右侧面板都能在页签行最右收起；收起后右侧留一条「参数」竖条，点它展开。主区不再渲染标题、种类与状态行，当前条目靠左侧列表高亮识别。

侧栏内容随 tab 切换：模板工作台是模板列表，组件工作台是种类列表，视觉实验室是用例菜单；外壳（白底、边缘投影、可收起）与 agent 页同款。

执行、截图、像素比对与基线读写都在宿主（`bangumi/src/utils/web/visual/`），页面只发起请求并轮询进度。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：三个 tab、模板状态、组件状态、视觉实验室状态与轮询；外壳复用 `.appFrame` / `.appConversation` | `web/src/page/test/index.tsx` | 改页面骨架、tab 切换或执行流程 |
| `components/LabStream.tsx` | 两个工作台共用的聊天流外壳：预览区与底部输入卡；组件工作台挂 `data-lab-preview`，模板工作台挂 `data-template-preview`；不再渲染标题与种类行 | `web/src/page/test/components/LabStream.tsx` | 改聊天流布局或输入卡 |
| `components/LabWorkbench.tsx` | 组件工作台主区：把当前种类与载荷交给 `LabPreview` | `web/src/page/test/components/LabWorkbench.tsx` | 改组件工作台的预览入口 |
| `components/LabParams.tsx` | 组件工作台右侧面板：「参数 / 视觉用例」两页，页签行最右可收起；参数页按结果接口 schema 生成载荷 | `web/src/page/test/components/LabParams.tsx` | 改组件工作台的页签或用例交互 |
| `components/TemplateWorkbench.tsx` | 模板工作台主区：把当前模板与参数交给 `TemplateStage`，并包 `ContentErrorBoundary` | `web/src/page/test/components/TemplateWorkbench.tsx` | 改模板工作台的预览入口或兜底 |
| `components/TemplateParams.tsx` | 模板工作台右侧面板：「参数 / 视觉用例」两页，页签行最右可收起；参数页按接口 schema 生成字段 | `web/src/page/test/components/TemplateParams.tsx` | 改模板参数面板或用例展示 |
| `components/lab/LabPanelTabs.tsx` | 两个右侧面板共用的页签行：「参数 / 视觉用例」与最右的收起钮 | `web/src/page/test/components/lab/LabPanelTabs.tsx` | 改参数面板页签或收起钮 |
| `components/lab/LabCaseList.tsx` | 用例列表：状态徽标、跑单条/全部/未通过与「对比」；`showKind` 时标题带结果种类 | `web/src/page/test/components/lab/LabCaseList.tsx` | 改用例列表的展示与动作 |
| `components/lab/LabList.tsx` | 共用导航列表：按分组列出条目、高亮当前项；种类挂 `data-lab-kind`，模板挂 `data-lab-template` | `web/src/page/test/components/lab/LabList.tsx` | 改左侧列表的分组与选中 |
| `components/lab/LabKindList.tsx` | 组件工作台侧栏：把 18 种结果交给 `LabList` | `web/src/page/test/components/lab/LabKindList.tsx` | 改种类列表 |
| `components/lab/LabTemplateList.tsx` | 模板工作台侧栏：把 12 个模板交给 `LabList` | `web/src/page/test/components/lab/LabTemplateList.tsx` | 改模板列表 |
| `components/lab/LabPreview.tsx` | 把载荷与边界状态装配成假 `ToolItemView`，交给 `ToolResultView`（`data-lab-preview` 钩子） | `web/src/page/test/components/lab/LabPreview.tsx` | 改组件预览的装配方式或失败文案 |
| `components/lab/SchemaForm.tsx` | 两个工作台共用的参数表单：顶层字段各一张卡（卡头为字段名与数组动作），按 schema 生成枚举、数组、对象与 JSON 控件，字段名直接用接口属性名 | `web/src/page/test/components/lab/SchemaForm.tsx` | 改类型映射、卡片或控件 |
| `types/paramSchema.ts` | 参数 schema 形状：字段、类型节点、枚举、数组项与对象字段 | `web/src/page/test/types/paramSchema.ts` | 改解析器与表单之间的契约 |
| `virtual.d.ts` | `virtual:template-schemas` 与 `virtual:result-schemas` 的虚拟模块声明 | `web/src/page/test/virtual.d.ts` | 改虚拟模块类型 |
| `web/tools/parse-view-schemas.mjs` | 构建期解析器：扫描模板 `types.ts` 与 contract `ToolResultMap`，用 TypeScript checker 生成 schema；由 Vite 插件以虚拟模块注入 | `web/tools/parse-view-schemas.mjs` | 改类型映射、解析范围或新增接口 |
| `constants/labViews.ts` | 引用共享 `PREVIEW_VIEWS`，并列出 5 种边界状态 | `web/src/page/test/constants/labViews.ts` | 改边界状态选项 |
| `types/lab.ts` | 转发共享 `PreviewView` 为 `LabView`，并定义 `LabCase` | `web/src/page/test/types/lab.ts` | 改工作台的数据形状 |
| `utils/labPayload.ts` | `isRecord` 与 `cloneSample`（示例深拷贝，避免表单改到模块常量） | `web/src/page/test/utils/labPayload.ts` | 改示例拷贝或对象收窄 |
| `components/TestSidebar.tsx` | 视觉实验室侧栏：用例分组 + 状态徽标，底部「只跑未通过 / 跑全部」 | `web/src/page/test/components/TestSidebar.tsx` | 改用例菜单、徽标或批量动作 |
| `components/TestCaseView.tsx` | 视觉实验室主区：三图并排（基准图/本次截图/差异图）、判定、可折叠步骤与底部动作 | `web/src/page/test/components/TestCaseView.tsx` | 改三图布局、判定栏或动作 |
| `utils/cases.tsx` | 用例派生：分组、状态与徽标文案、未通过计数 | `web/src/page/test/utils/cases.tsx` | 改分组顺序、徽标文案或判定 |
| `styles/lab.css` | 测试页侧栏与参数面板皮肤：种类/模板列表、顶层字段卡与卡头、字段控件、对象数组行列表与原始值编辑 | `web/src/page/test/styles/lab.css` | 改测试页侧栏与参数面板皮肤 |
| `styles/test.css` | 测试页框架：顶部占位分段、侧栏、参数面板（粉调底）、两个工作台的聊天流与视觉实验室的三图并排 | `web/src/page/test/styles/test.css` | 改测试页皮肤 |
| `web/src/components/views/preview/templates.tsx` | 模板工作台登记：`TemplatePreview`、`TEMPLATE_PREVIEWS` 与 `TemplateStage`，负责 12 个模板的渲染入口 | `web/src/components/views/preview/templates.tsx` | 加 / 改模板工作台的模板表或渲染入口 |
| `web/src/components/views/preview/template-samples.ts` | 12 份模板示例 props（按模板 props 类型注解） | `web/src/components/views/preview/template-samples.ts` | 改模板示例参数 |
| `web/src/components/segment/index.tsx` | 橡皮分段（共享）：顶部三段 tab 与图视图切换共用 | `web/src/components/segment/index.tsx` | 改分段动画或尺寸 |

## 规则

**1. 视觉实验室只发起与展示，不自己算差异。**

- **规则**：执行、截图、像素比对、基线读写都在宿主；页面只调 `fetchVisualCases` / `runVisualRegression` / `fetchVisualProgress` / `approveVisualBaseline` 并渲染。基线按平台分目录；执行器固定有头、按 2x 设备像素比截图。
- **为什么**：浏览器侧既没有稳定的渲染环境，也没有平台基线；在前端算一份只会和宿主的口径分叉。
- **后果**：前端自算折扣（比如拿 `html2canvas`）会得到与基线不可比的图，红灯绿灯都不作数。

**2. 两个工作台都只在前端模拟，但走两条渲染路径。**

- **规则**：组件工作台必须经过 `ToolResultView`（`LabPreview` 只装配 `ToolItemView`），边界状态只造状态不改组件；模板工作台直接渲染 `TemplateStage`，外面包 `ContentErrorBoundary`，参数是模板 props。两者都不请求宿主、不读会话。
- **为什么**：组件工作台要测容器的四类回落（空结果、失败、未登记种类、未登记工具）；模板工作台要测模板自己的结构与降级，绕开业务组件与载荷映射。
- **后果**：两条路径混用后，模板会重新依赖载荷字段，或者组件工作台看不到容器兜底。

**3. 外壳复用主界面类名，不另写栅格与收起动画。**

- **规则**：根节点挂 `.appFrame`（带 `data-sidebar`），主区挂 `.appConversation`，收起入口用 `.appCollapseBubbles`；侧栏是页面自己的 `.testSide`。侧栏开合读写 `state.ui.collapsed` 与 `actions.toggleSidebar`，并挂 `useResponsiveCollapse`。
- **为什么**：主界面侧栏的宽度、白底、边缘阴影与收起动画只有一份实现，页面各写一套必然漂移。

**4. 执行器契约：`tab=lab` 与 `data-lab-*` 保持不变。**

- **规则**：视觉回归执行器（`bangumi/src/utils/web/visual/run.ts`）打开 `/test?tab=lab&kind=<kind>&case=<case>`；参数面板默认在右侧展开（页签行可收起），执行器靠 `data-lab-raw` 写载荷、`data-lab-preview` 截图；原始载荷框默认折叠，执行器先用 `data-lab-raw-toggle` 展开，再填 `data-lab-raw`。种类列表上的 `data-lab-kind` 供人工定位。执行器每次新开页面，面板展开态不落盘，所以默认值必须保持展开。模板工作台不参与执行器契约：`data-template-preview` 只是页面钩子，`data-lab-template` 也不被执行器读取。前端改 URL 参数名或上述 `data-lab-*` 属性时，执行器同一次改动里同步。
- **为什么**：选择器与 URL 是跨端契约——前端一改名，执行器只会「等不到元素」然后超时，而快照与构建都不会报错。
- **后果**：超时 60 秒后整批用例报 `error`，排查时看不出是选择器断了还是页面崩了。

**5. 模板工作台编辑模板 props，不从载荷取数。**

- **规则**：新增模板时在 `preview/templates.tsx` 登记 `id / name / unit / kinds / sample / 渲染器`，并在 `template-samples.ts` 写一份带模板 props 类型的示例；模板工作台只把这份示例交给模板。参数表单的 schema 由 `web/tools/parse-view-schemas.mjs` 在构建期从 `*TemplateProps` 解析，字段名直接取 prop 名，不维护模板中文名、提示或分组；复杂联合、元组、`Record` 与 `unknown` 回落 JSON，不手工补映射。示例必须是业务层可能发出的合法组合：例如作品卡片的 `layout` 由 `subjectLayout(count)` 决定（≤4 卡片、>4 列表），6 条示例应写 `rows`。模板的「视觉用例」页按 `kinds` 反查使用它的结果用例，点条目跳到组件工作台看载荷与预览，不在模板工作台渲染载荷。不要让模板工作台按 `result.kind` 取载荷，也不要让模板组件读载荷。
- **为什么**：模板的接口是 props；从载荷取数会把业务映射带回工作台，模板工作台就测不到模板本身。模板没有独立截图用例，复用使用它的组件用例只有一份真相，也避免为模板再造一套基线。
- **后果**：一旦从载荷取数，新增一种结果会牵动模板工作台，模板与业务组件的边界重新糊在一起；给模板另造一套基线则会和组件用例重复维护。

**6. 两个工作台共用 schema 表单。**

- **规则**：`web/tools/parse-view-schemas.mjs` 同时解析模板 `*TemplateProps` 与 contract `ToolResultMap`；`SchemaForm` 只按 schema 渲染，字段名直接取接口属性名。**顶层字段各一张卡**：卡头是字段名（含数组条数与「+ 添加」），卡体是该字段的控件；对象与数组在卡内不再重复画标题框。卡材质取自共享 `.appCard`，页面只把悬停抬升归零（输入容器不是可点展示块）。字面量联合出枚举，对象数组出可折叠的行列表：条目之间一条发丝线，不画内框，标题是路径（`items[0]`）；字符串数组出行编辑，元组/联合/`Record`/`unknown` 回落 JSON。示例值只作初始值（模板 `template-samples.ts`、结果 `preview/samples`），不参与类型判断。
- **为什么**：两个工作台面对的都是接口，字段/控件不应各维护一份词表；类型映射只写一次，新增字段自动出现。
- **后果**：一旦把字段名、提示、枚举写回工作台，接口新增字段就要同时改表单；两边开始漂移。

**7. 页面懒加载。**

- **规则**：`web/src/router/routes.tsx` 用 `lazy(import('../page/test'))`；示例载荷、模板示例与视觉用例不进主包。

## 边界

不覆盖：模板与业务组件本身（`web/src/components/views/`）；结果容器与四态（`web/src/components/views/ToolResultView.tsx`）；视觉执行器、基线图与用例数据（`bangumi/src/utils/web/visual/`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。测试页不写回宿主，也不产生会话记录；批准基线走宿主接口，不在前端写文件。

视觉回归命令是 `npm run check:visual`（跑并比对）与 `npm run visual:approve`（重跑并重建基线），两者都不进 `npm run check`。
