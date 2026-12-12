# agent：Agent 配置浏览

## 功能介绍

`/agent` 是**宿主 Agent 配置的只读页面**，两个视图用侧栏顶部的胶囊切换：

- **提示词**：左侧按「系统提示词 / 工具契约 / 动态段」列出全部段；右侧只展示两件事——注入时机与正文。系统段是「每轮携带」，工具契约是「调用 `<工具>` 成功后追加」，动态段是「`<工具>` 返回结果满足条件时追加」并直接写出条件。
- **工具**：左侧列出 10 个工具；右侧先给总览（`name` 与 `description` 各占一块，下面按 `01 作品搜索 / 02 人物搜索 …` 列出该工具的 API），点任一 API 进入详情——中间是结果预览，右侧是当前 API、产出 kind / 意图 / 组件、响应示例，以及回链模板与要拼的字段。

数据只有两个来源：`GET /api/prompts`（宿主按 `PROMPT_CONFIG` 投影）与 `GET /api/tools`（宿主按工具注册表投影）。回链模板与结果的默认展示意图来自 `@bgm/contract` 的 `RESULT_SPECS`，页面不写 URL、不写字段名。

页面外壳对齐主界面：根节点挂 `.appFrame`（带 `data-sidebar`，提供两列栅格、收起列宽过渡与 `--app-sidebar-*` 宽度），主区挂 `.appConversation`（白底），收起入口用共享 `.appCollapseBubbles`。侧栏本身是页面自己的 `.agentSide`：白底、`--app-shadow-edge` 边缘投影、可收起；顶部是品牌行与视图胶囊（`Segment` 的 `sm` 档），下面一条发丝线隔开分支菜单；开合读写全局 `ui.collapsed`（`actions.toggleSidebar`），并挂 `useResponsiveCollapse`，与主界面共享同一份收起状态。主区不再有浮层分段，内容从顶部第一行开始。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：并行拉取两个目录、视图胶囊状态、侧栏选中、面板分流；外壳挂共享 `.appFrame` / `.appConversation`，侧栏开合读全局 `ui.collapsed` | `web/src/page/agent/index.tsx` | 改页面骨架、侧栏开合或状态 |
| `web/src/components/segment/index.tsx` | 橡皮分段（共享）：侧栏顶部的视图切换，`size="sm"` 是侧栏尺寸，与测试页共用 | `web/src/components/segment/index.tsx` | 改视图切换的动画或尺寸 |
| `components/PromptPanel.tsx` | 提示词详情：注入时机两行 + 正文大卡 | `web/src/page/agent/components/PromptPanel.tsx` | 改提示词详情的展示 |
| `components/ToolPanel.tsx` | 工具总览与 API 详情：信息块、API 大块、预览、说明与回链 | `web/src/page/agent/components/ToolPanel.tsx` | 改工具页布局 |
| `styles/agent.css` | 页面配色变量、白底、侧栏 `.agentSide`（白底 + 边缘投影 + 收起位移 + 顶部视图胶囊）、卡片内排版；栅格与列宽过渡由共享 `.appFrame` 提供 | `web/src/page/agent/styles/agent.css` | 改页面皮肤 |
| `web/src/components/icons/PanelIcon.tsx` | 折叠图标（共享）：默认三横线 16px，主界面用分栏 18px，主界面侧栏与配置页折叠钮、收起气泡共用 | `web/src/components/icons/PanelIcon.tsx` | 改折叠图标形状 |
| `web/src/components/branchMenu/index.tsx` | **分支菜单（共享）**：分组展开、活动项沿分支高亮、左侧滑块；选中项只高亮文字，不加底色 | `web/src/components/branchMenu/index.tsx` | 改树形导航、分支动画或选中态 |
| `web/src/components/branchMenu/branchMenu.css` | 分支菜单样式：主干、分支线、选中分支的描边动画 | `web/src/components/branchMenu/branchMenu.css` | 改分支菜单外观 |

## 规则

**1. 页面只读宿主目录，不写第二份提示词或工具事实。**

- **规则**：提示词段、工具名、description、API 端点与参数都来自 `/api/prompts` / `/api/tools`；页面不缓存常量表，也不从源码里抄文案。
- **为什么**：宿主改了提示词或工具声明，页面应立刻反映；抄第二份后改一处就会留下旧文本。
- **后果**：页面显示旧文案，类型检查与注释检查都不会报错。

**2. 预览必须走共享 `PreviewStage`。**

- **规则**：API 详情的中间区用 `web/src/components/views/preview/index.tsx` 的 `PreviewStage` + `previewViewOf(kind)`，与实验室共用同一份示例载荷与 `ToolResultView` 容器；预览按结果种类装配，不按展示意图；不要在新页面直接调视图组件或贴截图。
- **为什么**：预览要等价于线上渲染路径；两处各写一套装配，回落行为（空结果、失败、未登记）就会分叉。
- **后果**：配置页看着正常，线上视图却走了另一条路径。

**3. 回链只展示模板与字段，不手写 URL。**

- **规则**：回链读 `@bgm/contract` 的 `RESULT_SPECS[kind].site.page`，把 `{字段}` 高亮显示，并在下方列出要拼的字段；不写 `https://bgm.tv/...` 字面量。
- **为什么**：模板是唯一来源，宿主改映射时页面自动跟随。
- **后果**：页面显示旧链接，且与工具页、正文外链不一致。

**4. 页面懒加载。**

- **规则**：`web/src/router/routes.tsx` 用 `lazy(import('../page/agent'))`；示例载荷随共享预览 chunk 走，不进主包。
- **为什么**：配置页是低频入口，示例 JSON 对聊天首屏是纯负担。

**5. 外壳对齐主界面，不另写栅格与收起动画。**

- **规则**：根节点挂 `.appFrame`（带 `data-sidebar`），主区挂 `.appConversation`（白底），收起入口用 `.appCollapseBubbles` / `.appCollapseBubble`；侧栏是页面自己的 `.agentSide`，只补白底、内距、`--app-shadow-edge` 投影与子项锁宽，栅格列宽与收起位移沿用共享的 `--app-sidebar-full` / `--app-sidebar-content`。侧栏开合读写 `state.ui.collapsed` 与 `actions.toggleSidebar`，并挂 `useResponsiveCollapse`。
- **为什么**：主界面侧栏的宽度、白底、边缘阴影与收起动画只有一份实现，页面各写一套必然漂移；两页共用同一收起状态，进出两页时侧栏形态一致。
- **后果**：另写一套外壳后，改主界面侧栏不会同步到这里，且两页各算一套收起状态，来回跳转时侧栏会突然弹开或收拢。

## 边界

不覆盖：提示词文案与注入时机（宿主 `bangumi/src/prompt/`）；工具声明与上游 API（`bangumi/src/tools/`）；结果视图与示例载荷（`web/src/components/views/preview/`）；路由与路径常量（`web/src/router/`、`web/src/constants/paths.ts`）。
