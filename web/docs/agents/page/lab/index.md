# lab：卡片实验室

> 覆盖 `web/src/page/lab/` ｜ 核对 2026-12-02

## 功能介绍

`/lab` 是**结果视图的沙盒**：左列选 17 种 `result.kind` 之一，中间用真实视图渲染一份示例载荷，右边改载荷与边界状态。它不请求宿主、不读会话，全部在前端内存里模拟。

实验室按**结果种类**预览，不按展示意图：`[[show:意图|参数]]` 的解析与取数只发生在正文渲染时，这里直接给某种 kind 的载荷。

预览走**真实的 `ToolResultView` 容器**（`web/src/components/views/ToolResultView.tsx`），所以「空结果 / 调用失败 / 未登记种类 / 未登记工具」这四类回落和线上完全一致；改视图组件后刷新即可看到效果。

页面支持**深链**：`?kind=subject_search&case=empty` 直接落到某个种类与边界状态；`?visual=1` 表示这次打开是给截图脚本用的，此时不渲染视觉测试台浮窗，避免浮窗被截进基线。深链只为「从用例列表跳到对应状态」与「执行器打开指定场景」服务，改种类时不会回写 URL。

右下角挂**视觉测试台浮窗**（`components/visual/`）：可拖动的玻璃圆钮浮标，点击开合、松手吸附并记位置；面板沿用共享 `dockPanel` 玻璃壳与 `BranchMenu` 分支树（分组 = 场景类别，行尾是状态徽标），只显示本次打开后的执行结果，刷新页面即清空；批量动作收在面板底部。点一条打开工作台弹窗（Esc 或点遮罩关闭）：左列同组用例，中间按原尺寸切换基准图 / 本次截图 / 差异图，右侧只放判定与可折叠步骤，并给执行与批准基线。执行、截图与比对都在宿主（`bangumi/src/utils/web/visual/`），浮窗只发起请求并轮询进度。

示例载荷是 17 份**真实查询结果的快照**，拷贝自 `artifacts/content-redesign/data/`（只读产物），按 `ToolResultOf<kind>` 的形状存放。`person-subjects` 的 `image` 是后补的：人物作品接口给的是字符串 `image`，原先宿主只认 `images` 对象，快照里因此缺封面。示例已上提到共享预览目录（`web/src/components/views/preview/samples/`），因为 Agent 配置页也要用同一份：

| 示例 | 对应 kind |
|---|---|
| `samples/subject-search.json` | `subject_search` |
| `samples/subject-browse.json` | `subject_browse` |
| `samples/subject-relations.json` | `subject_relations` |
| `samples/person-subjects.json` | `person_subjects` |
| `samples/person-search.json` | `person_search` |
| `samples/subject-persons.json` | `subject_persons` |
| `samples/character-search.json` | `character_search` |
| `samples/subject-characters.json` | `subject_characters` |
| `samples/person-characters.json` | `person_characters` |
| `samples/calendar.json` | `calendar` |
| `samples/episodes.json` | `episodes` |
| `samples/episode-details.json` | `episode_details` |
| `samples/subject-details.json` | `subject_details` |
| `samples/person-details.json` | `person_details` |
| `samples/character-details.json` | `character_details` |
| `samples/subject-comments.json` | `subject_comments` |
| `samples/user-collections.json` | `user_collections` |

页面按需加载（`web/src/router/routes.tsx` 里 `lazy(import('../page/lab'))`），示例 JSON 只在该路由被访问时下载，不进主包。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：种类状态、载荷状态、边界状态与三列布局 | `web/src/page/lab/index.tsx` | 改实验室布局或状态切换 |
| `constants/views.ts` | 引用共享 `PREVIEW_VIEWS`，并列出 5 种边界状态 | `web/src/page/lab/constants/views.ts` | 改分组或状态文案 |
| `types/index.ts` | 转发共享 `PreviewView` 为 `LabView`，并定义 `LabCase` | `web/src/page/lab/types/index.ts` | 改实验室的数据形状 |
| `utils/payload.ts` | `isRecord` 与 `cloneSample`（示例深拷贝，避免表单改到模块常量） | `web/src/page/lab/utils/payload.ts` | 改示例拷贝或对象收窄 |
| `components/LabKindList.tsx` | 左列：按分组列出种类并高亮当前项 | `web/src/page/lab/components/LabKindList.tsx` | 改左列分组与导航 |
| `components/LabPreview.tsx` | 把载荷与状态装配成假 `ToolItemView`，交给 `ToolResultView` | `web/src/page/lab/components/LabPreview.tsx` | 改预览的装配方式或失败文案 |
| `components/LabPayloadForm.tsx` | 字段表单：文本 / 数字 / 布尔 / JSON 控件；对象展开成子字段，对象数组按项编辑 | `web/src/page/lab/components/LabPayloadForm.tsx` | 改字段控件或数组编辑 |
| `components/LabRawPayload.tsx` | 整段 JSON 编辑（语法错时保留上一份载荷）与重置示例 | `web/src/page/lab/components/LabRawPayload.tsx` | 改原始载荷编辑 |
| `components/visual/VisualDock.tsx` | 可拖动浮标（共享 `utils/dockGeometry.ts` / `dockStorage.ts` 的几何与位置存储）与面板定位；只保留本次打开后的结果，轮询走 session 进度 | `web/src/page/lab/components/visual/VisualDock.tsx` | 改浮窗入口、拖动手感、轮询节奏 |
| `components/visual/VisualPanel.tsx` | 共享 `dockPanel` 玻璃壳 + `BranchMenu` 分支树（按场景类别分组、叶子「作品搜索 · 字段全缺失」），底部放批量执行 | `web/src/page/lab/components/visual/VisualPanel.tsx` | 改分组、徽标文案、批量动作 |
| `components/visual/VisualCaseDialog.tsx` | 工作台弹窗（Esc、点遮罩关闭）：左列同组用例、中间 768 原尺寸大图（基准/本次/差异切换）、右侧判定与可折叠步骤；未执行时基准图直接读基线接口 | `web/src/page/lab/components/visual/VisualCaseDialog.tsx` | 改用例详情布局与动作 |
| `styles/lab.css` | 三列框架、左列列表、字段控件、数组子卡与按钮；中列底色是 `--bgm-bg`（展示卡要浮起来），卡材质来自共享 `.appCard` | `web/src/page/lab/styles/lab.css` | 改实验室皮肤 |
| `styles/visual.css` | 状态徽标、浮标状态点、面板底部动作行、详情三图与判定；浮标与面板材质来自 `web/src/styles/dock.css` | `web/src/page/lab/styles/visual.css` | 改测试台皮肤 |
| `samples/*.json` | 17 份真实载荷快照（共享预览目录） | `web/src/components/views/preview/samples/` | 改示例数据 |

## 规则

**1. 示例载荷是契约的形状，契约改了示例要跟着改。**

- **规则**：`packages/contract/src/tool-results.ts` 的 `ToolResultMap` 增删字段后，同步改对应的 `samples/*.json`；新增一种 kind 时，契约（含 `RESULT_SPECS` 的归属工具与默认意图）→ `web/src/components/views/registry.tsx` → `web/src/components/views/preview/index.tsx` 的 `SEEDS` 加一项（`satisfies Record<ToolResultKind, PreviewSeed>` 强制覆盖，`LAB_VIEWS` 直接引用它）、`samples/` 加一份。预览条目不再手写工具名与组件名，分别从 `RESULT_SPECS` 与 `TOOL_VIEWS` 取。
- **为什么**：示例没有类型检查（JSON 导入只推断结构），字段名写错不会报错，只会在预览里静默缺一段。
- **后果**：实验室看着正常，线上视图却因为字段对不上而整段省略。

**2. 预览必须经过 `ToolResultView`。**

- **规则**：`LabPreview` 只负责装配 `ToolItemView`（`name` / `result.data` / `isError`），渲染一律交给容器；不要在实验室里直接调视图组件。
- **为什么**：容器的四类回落（空结果、失败、未登记种类、未登记工具）是线上行为的一部分；绕开容器就测不到回落。
- **后果**：实验室永远显示「正常」，回落逻辑直到线上才第一次被执行。

**3. 边界状态只造状态，不改组件。**

- **规则**：空结果由 `emptyOf()` 把 `data` 清空或把每天 `subjects` 清空；失败状态给 `isError` 与 `errorText`；未登记状态改 `kind` 或工具名。视图与容器不为实验室加分支。
- **为什么**：实验室是观察窗口，不是第二套渲染逻辑；一旦为它加分支，测的就不是线上那条路径。
- **后果**：实验室通过、线上失败的「只在沙盒里成立」的 bug。

**4. 实验室不进主包。**

- **规则**：路由用 `lazy` 动态加载，示例 JSON 随共享预览 chunk 走；不要把 lab 的组件或示例引到主界面。
- **为什么**：132KB 的示例载荷对聊天页是纯负担，而实验室是开发期工具。
- **后果**：主包变大、首屏变慢，且没有任何功能收益。

**5. 三个 `data-lab-*` 钩子是执行器的定位契约，改名要两边一起改。**

- **规则**：`data-lab-kind` 标在左列按钮上（值为 `result.kind`）、`data-lab-raw` 标在原始载荷文本框、`data-lab-preview` 标在预览容器；宿主执行器（`bangumi/src/utils/web/visual/run.ts` 的 `DOM`）按这三个属性定位，靠它们完成「选种类 → 写载荷 → 截预览」。
- **为什么**：选择器是跨端契约——前端一改名，执行器只会「等不到元素」然后超时，而快照与构建都不会报错。
- **后果**：超时 60 秒后整批用例报 `error`，排查时看不出是选择器断了还是页面崩了。

**6. 视觉测试台只做发起与展示，不自己算差异。**

- **规则**：执行、截图、像素比对、基线读写都在宿主；浮窗只调 `fetchVisualCases` / `runVisualRegression` / `fetchVisualProgress` / `approveVisualBaseline` 并渲染。基线按平台分目录；执行器固定有头、按 2x 设备像素比截图；浮窗进度只取本次结果，刷新页面即清空。
- **为什么**：浏览器侧既没有稳定的渲染环境，也没有平台基线；在前端算一份只会和宿主的口径分叉。
- **后果**：前端自算折扣（比如拿 `html2canvas`）会得到与基线不可比的图，红灯绿灯都不作数。

## 边界

不覆盖：视图组件本身（`web/src/components/views/`）；结果容器与四态（`web/src/components/views/ToolResultView.tsx`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。实验室不写回宿主，也不产生会话记录。

视觉回归的执行器、基线图与用例数据都在宿主，入口见 [web 服务端](../../../../../bangumi/docs/agents/utils/web/index.md)；命令是 `npm run check:visual`（跑并比对）与 `npm run visual:approve`（重跑并重建基线），两者都不进 `npm run check`。
